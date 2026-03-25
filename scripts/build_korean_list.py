import argparse
import csv
import json
import math
import os
import re
from collections import defaultdict

from wordfreq import top_n_list
from kiwipiepy import Kiwi
from hangul_romanize import Transliter
from hangul_romanize.rule import academic
from transformers import MarianMTModel, MarianTokenizer

HANGUL_RE = re.compile(r'^[가-힣]+$')

POS_MAP = {
    'NNG': 'noun',
    'NNP': 'noun',
    'NNB': 'noun',
    'NR': 'numeral',
    'NP': 'pronoun',
    'MM': 'determiner',
    'VV': 'verb',
    'VA': 'adjective',
    'VX': 'verb',
    'VCP': 'verb',
    'VCN': 'verb',
    'MAG': 'adverb',
    'MAJ': 'adverb',
    'IC': 'interjection',
}

ALLOWED_POS = set(POS_MAP.keys())

LEVEL_TARGETS = [500, 700, 700, 700, 650, 650, 600]


class Translator:
    def __init__(self, model_name='Helsinki-NLP/opus-mt-ko-en'):
        self.model_name = model_name
        self.tokenizer = MarianTokenizer.from_pretrained(model_name)
        self.model = MarianMTModel.from_pretrained(model_name)

    def translate_batch(self, texts):
        batch = self.tokenizer(texts, return_tensors='pt', padding=True, truncation=True)
        gen = self.model.generate(**batch, max_length=64)
        return [t.strip() for t in self.tokenizer.batch_decode(gen, skip_special_tokens=True)]


def normalize_gloss(gloss: str) -> str:
    if not gloss:
        return ''
    gloss = gloss.strip()
    gloss = gloss.replace(' .', '.')
    gloss = re.sub(r'\s+', ' ', gloss)
    gloss = gloss.strip()
    if gloss and gloss[0].isalpha():
        gloss = gloss[0].lower() + gloss[1:]
    return gloss


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--target', type=int, default=4500)
    parser.add_argument('--candidates', type=int, default=20000)
    parser.add_argument('--out', default='data/words.json')
    parser.add_argument('--csv', default='data/words_full.csv')
    parser.add_argument('--cache', default='data/translation_cache.json')
    parser.add_argument('--no-translate', action='store_true')
    args = parser.parse_args()

    kiwi = Kiwi()
    romanizer = Transliter(academic)

    token_list = [t for t in top_n_list('ko', args.candidates) if HANGUL_RE.match(t)]

    lemma_stats = defaultdict(lambda: {'freq': 0.0, 'pos': None, 'tokens': set()})

    total_tokens = len(token_list)
    for idx, token in enumerate(token_list):
        analyses = kiwi.analyze(token, top_n=1)
        if not analyses:
            continue
        morphs = analyses[0][0]
        content = [m for m in morphs if m.tag in ALLOWED_POS]
        if not content:
            continue

        lemma = None
        pos_tag = None

        for m in content:
            if m.tag in ('VV', 'VA', 'VX', 'VCP', 'VCN'):
                lemma = m.form
                if not lemma.endswith('다'):
                    lemma = lemma + '다'
                pos_tag = m.tag
                break

        if lemma is None:
            if len(content) == 1 and content[0].form == token:
                lemma = token
                pos_tag = content[0].tag
            else:
                lemma = token
                pos_tag = content[0].tag

        if not lemma:
            continue
        if not HANGUL_RE.match(lemma.replace('다', '')):
            continue

        # wordfreq's Korean zipf_frequency requires MeCab. Use rank-based proxy instead.
        rank_weight = (total_tokens - idx) / total_tokens
        lemma_stats[lemma]['freq'] += rank_weight
        lemma_stats[lemma]['pos'] = pos_tag
        lemma_stats[lemma]['tokens'].add(token)

    items = []
    for lemma, info in lemma_stats.items():
        pos_tag = info['pos']
        pos = POS_MAP.get(pos_tag, 'other')
        freq = info['freq']
        items.append({
            'lemma': lemma,
            'pos_tag': pos_tag,
            'pos': pos,
            'freq': freq,
            'tokens': sorted(list(info['tokens'])),
        })

    items.sort(key=lambda x: x['freq'], reverse=True)
    items = items[: args.target]

    # Determine levels by rank distribution
    levels = []
    idx = 0
    for level, count in enumerate(LEVEL_TARGETS, start=1):
        for _ in range(count):
            if idx >= len(items):
                break
            levels.append(level)
            idx += 1
    while len(levels) < len(items):
        levels.append(7)

    # Translation cache
    cache = {}
    if os.path.exists(args.cache):
        with open(args.cache, 'r', encoding='utf-8') as f:
            cache = json.load(f)

    translator = None
    if not args.no_translate:
        translator = Translator()

    # Batch translate
    BATCH = 48
    for i, item in enumerate(items):
        if item['lemma'] in cache:
            continue
        if not translator:
            cache[item['lemma']] = ''
            continue

        batch = []
        batch_indices = []
        for j in range(i, min(i + BATCH, len(items))):
            lemma = items[j]['lemma']
            if lemma in cache:
                continue
            batch.append(lemma)
            batch_indices.append(j)
        if not batch:
            continue
        translated = translator.translate_batch(batch)
        for lemma, gloss in zip(batch, translated):
            cache[lemma] = normalize_gloss(gloss)
        # persist cache
        with open(args.cache, 'w', encoding='utf-8') as f:
            json.dump(cache, f, ensure_ascii=False, indent=2)

    data = []
    for i, item in enumerate(items, start=1):
        lemma = item['lemma']
        roman = romanizer.translit(lemma.replace('다', '')) if lemma else ''
        gloss = cache.get(lemma, '')
        freq = item['freq']
        tier = 'A' if freq >= 5.0 else 'B' if freq >= 4.5 else 'C' if freq >= 4.0 else 'D'
        register = 'everyday' if freq >= 5.0 else 'mixed' if freq >= 4.2 else 'formal'
        data.append({
            'rank': i,
            'lemma': lemma,
            'romanization': roman,
            'english': gloss,
            'pos': item['pos'],
            'pos_tag': item['pos_tag'],
            'level': levels[i-1] if i-1 < len(levels) else 7,
            'freq_score': round(freq, 3),
            'freq_tier': tier,
            'register': register,
            'tokens': item['tokens'],
        })

    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    with open(args.csv, 'w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=list(data[0].keys()))
        writer.writeheader()
        writer.writerows(data)

    print(f'Generated {len(data)} entries to {args.out}')


if __name__ == '__main__':
    main()
