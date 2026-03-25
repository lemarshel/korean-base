# Methodology — Korean 4,500 Lemma MVP

## Overview
This MVP builds a lemma-based list using:
- **wordfreq** for candidate ranking (proxy frequency)
- **Kiwi** for segmentation + lemmatization
- **rule-based cleanup** to remove particles/endings and deduplicate variants

## Canonical forms
- Verbs/adjectives: dictionary form ending in **-다**
- Nouns: base lemma form
- Determiners/pronouns/numerals: base lemma form
- Particles/endings: excluded from core list

## Candidate generation
1. Pull top 20k Korean tokens from wordfreq.
2. Filter to Hangul-only tokens.
3. Run Kiwi, select the main content lemma.
4. Aggregate per-lemma frequency using rank-based weights.

## Deduplication rules
- Particle-attached forms collapse to base lemma.
- Conjugated verbs collapse to dictionary form.
- Compounds are kept as lemmas if they are common surface forms.

## Ranking
- Sort by aggregated rank-weighted frequency.
- Trim to **4,500** lemmas.
- Assign levels with target distribution: 500 / 700 / 700 / 700 / 650 / 650 / 600.

## Output schema
Each entry includes:
- `rank`
- `lemma`
- `romanization`
- `english`
- `pos`
- `pos_tag`
- `level`
- `freq_score`
- `freq_tier`
- `register`
- `tokens` (observed surface variants)

## Known gaps (next)
- Replace rank proxy with real corpus frequencies (Sejong + OPUS).
- Add RU translations.
- Generate natural examples per lemma.
- Add audio sources.
