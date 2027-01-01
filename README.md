# Uplift modelling: who should see the ad?

Most marketing targets people who are likely to buy. But some would buy anyway, so the ad is wasted
on them. This project finds people who buy **because of** the ad, using 14 million real records.

**Python, XGBoost, DuckDB, causal inference, Streamlit, React, TypeScript, pytest**

**[Open the live app](https://shubhamydvv.github.io/uplift-modelling/)**

![Web app: the most profitable share of people to show an ad to](docs/web.jpg)

![Campaign planner: the most profitable share of people to target](docs/dashboard.jpg)

## What you can do in the dashboard
| Page | What it answers |
|---|---|
| Campaign planner | With my costs and profit, how many people should see the ad? |
| Who responds | Which groups does the ad really change? |
| Can we trust it? | Was the experiment fair, and did the complex models win? |
| Plan a new test | How many people does my next experiment need? |

![Can we trust it: a careless comparison makes the ad look 2.1 times better than it is](docs/trust.jpg)

## Key findings
1. **The ad works, but only for a small group.** It adds 8.7 buyers per 10,000 people (95% interval
   7.5 to 10.0), on top of 21.3 who would buy anyway. The top-ranked 20% of people bring about 96% of
   the extra buyers.
2. **The fancy models did not win.** Simply targeting likely buyers worked as well as the best uplift
   model. The difference is -0.06, with a 95% interval from -0.26 to 0.15. I would use the simpler one.
3. **Comparing people who saw the ad with people who did not is misleading.** That suggests 525 extra
   buyers per 10,000 people who saw it. The corrected answer is about 248, because active shoppers
   are both more likely to see ads and more likely to buy.

| Method | Qini score (higher is better) | 95% interval | Extra buyers from top 20% |
|---|---:|---:|---:|
| **Likely buyers (chosen)** | **3.98** | 3.43 to 4.56 | 96% |
| One model (S-learner) | 3.92 | 3.36 to 4.49 | 97% |
| Direct effect (R-learner) | 3.80 | 3.28 to 4.39 | 94% |
| Two models (T-learner) | 2.27 | 1.69 to 2.86 | 76% |

The method was chosen on validation data. The table uses 4.2 million other people.

## A problem I found in the data
People were meant to be chosen for the ad at random, so nothing should predict who was chosen. But a
model could do it slightly better than chance (AUC 0.511, where 0.500 is random). People chosen for
the ad were already about 6% more likely to buy. The simple comparison gives 10.1 extra buyers,
which is about 16% too high.

To correct this, every result uses **doubly robust** scores. They combine each person's chance of being
chosen with their predicted chance of buying. A test on made-up data with a known answer shows
that this recovers the truth when the simple comparison does not.

## How it works
| File | Job |
|---|---|
| `uplift/prepare.py` | Downloads the data, checks its fingerprint, saves it in a fast format |
| `uplift/models.py` | Four ways to rank people |
| `uplift/evaluate.py` | Measures extra buyers, with intervals |
| `uplift/analyse.py` | Trains, chooses on validation data, tests on unseen people |
| `uplift/planning.py` | Turns results into profit, and works out the size of a new test |
| `dashboard/` | The four pages above |

## Run it
You need Python 3.11, about 8 GB of free memory, and a 297 MB download. The analysis takes about 2
minutes. On Windows, use a short folder path such as `C:\projects\uplift-modelling`.

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python run.py
.venv\Scripts\python -m streamlit run dashboard/app.py
```

Run the tests with `.venv\Scripts\python -m pytest`.

## Web app
The same four pages also exist as a fast web app in `web/`, made with React, TypeScript, GSAP and D3. It
does the campaign sums in the browser. Tests check that the plans and test sizes match Python.
It has a dark mode, a search box (Ctrl K) and a phone layout, and needs no server.

![Who responds, in the web app: one group gains from the ad and the rest barely change](docs/web-2.jpg)

You need Node 22 or newer.

```powershell
cd web
npm ci
npm test
npm run dev
```

`npm run build` makes a plain website in `web/dist`, ready for any static host.
The live app is that folder, on the `gh-pages` branch. After a new analysis, run
`python export_web.py` to refresh its data.

## Put it online
The dashboard also runs without the full data. `online_data/` holds a small copy with only what the
pages show, and it is used when `data/` has not been built. On Streamlit Community Cloud, choose this
repository, the main file `dashboard/app.py` and Python 3.11. The host installs the short list in
`dashboard/requirements.txt`. After a new build, refresh the copy with `python export_online.py`.

## Limits
- The correction can only fix differences that the 12 features show. Hidden differences could remain.
- Criteo hides what the features mean, so the model cannot say what kind of person responds.
- The data joins several ad campaigns. Another company's results could be different.
- The profit figures use example values that you choose. They are not from the data.

## Data
Criteo Uplift Prediction Dataset v2.1, by Criteo AI Lab. Licence: CC BY-NC-SA 4.0 (non-commercial use).
Source: https://huggingface.co/datasets/criteo/criteo-uplift

Diemert, E., Betlei, A., Renaudin, C., & Amini, M. R. (2018). A Large Scale Benchmark for Uplift Modeling.