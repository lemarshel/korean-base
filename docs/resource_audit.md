# Resource Audit — Korean Core Vocabulary MVP

## Primary corpus sources (open)
- **Sejong / Korean National Corpus**: backbone for modern Korean written + spoken data; used in multiple Korean NLP tools and lexicons.
- **OPUS (OpenSubtitles / movie subtitles)**: conversational, everyday usage coverage to balance formal corpora.

## Morphology & lemmatization
- **KiwiPie (Kiwi)**: fast analyzer trained on Sejong-derived data, good for lemmatization and POS.
- **MeCab-ko (via KoNLPy)**: widely used, fast segmentation option (not used in this MVP due to install constraints).
- **Khaiii / ModernKhaiii**: strong cross-check model (planned for later audits).

## Cross-check resources
- **wordfreq**: multi-corpus frequency signal used as a proxy for rank ordering in this MVP.
- **Open corpora catalogues**: used to plan future expansion with domain diversity.

## Notes / MVP constraints
- This MVP uses wordfreq top tokens + Kiwi lemmatization to produce a clean lemma list.
- Full multi-corpus blending (Sejong + OPUS + others) is planned next, once corpora ingestion scripts are wired.
