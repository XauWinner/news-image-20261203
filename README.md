[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/XauWinner/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/XauWinner/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

# Sum up 3 December's world news in one image

Entry for the [make.fun bounty "Sum up 3 December's world news in one image"](https://make.fun/bounty/news-image-20261203): a program that writes one image summing up the world's news of Thursday 3 December 2026 to `/output/entry.png`. The image is drawn at build time (Python/PIL) from the day's verified headlines — Kyiv under fire, Trump on defence spending, Kim heading home from China, the Epstein files bill, the Nobel Peace chair, and the Supreme Court's AR-15 debate — and `main.ts` copies it to the output directory.

Run it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
