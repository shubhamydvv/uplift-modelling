"""Build everything: python run.py   (first run downloads 297 MB)"""
from uplift import analyse, prepare

if __name__ == "__main__":
    prepare.prepare()
    results = analyse.main()
    print("Ad effect per 10,000 people:", results["ad_effect"])
    for name, model in results["models"].items():
        print(f"{name:15} qini {model['qini']:.3f} {model['qini_interval']}  gain share {model['gain_share']}")
    print("Best on validation:", results["chosen"])
    print("Best uplift model minus likely buyers:", results["uplift_model_minus_baseline"])
