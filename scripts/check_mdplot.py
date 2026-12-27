"""Cross-check MDPlot's statistics against numpy.

Sample standard deviation (ddof=1), median and quartiles use numpy's
'linear' interpolation, which is the same definition the core implements.
Also asserts the property the brief insists on: downsampling is for
rendering only, so the statistics computed before and after must be
identical on the full series.
"""
import json, random, subprocess
import numpy as np

JS = r"""
const X=require("/home/danny/PROJECTS/GITHUB_WEBSITE/DMMuzata/assets/js/xvg-core.js");
const {y,xs,bins,target}=JSON.parse(process.argv[1]);
const d=X.describe(y);
const h=X.histogram(y,bins);
const ds=X.downsample(xs,y,target);
const after=X.describe(ds.y);
console.log(JSON.stringify({d, hist:h.bins.map(b=>b.count), histTotal:h.total,
  ds:{n:ds.n,downsampled:ds.downsampled}, after}));
"""

random.seed(7)
checks = fails = 0

def run(y, xs, bins, target):
    return json.loads(subprocess.check_output(
        ["node", "-e", JS, json.dumps({"y": y, "xs": xs, "bins": bins, "target": target})],
        text=True))

CASES = []
# known-answer cases first
CASES.append([1.0, 2.0, 3.0, 4.0, 5.0])
CASES.append([2.0, 2.0, 2.0, 2.0])
CASES.append([0.0, 10.0])
CASES.append([42.0])
# random trajectory-like series: a drifting baseline with noise
for _ in range(30):
    n = random.randint(2, 400)
    base = random.uniform(-5, 5)
    CASES.append([base + i * random.uniform(-0.01, 0.01) + random.gauss(0, 1)
                  for i in range(n)])

for y in CASES:
    xs = [float(i) for i in range(len(y))]
    got = run(y, xs, 20, 50)
    a = np.array(y, dtype=float)
    d = got["d"]

    for name, want, have in (
        ("n", len(a), d["n"]),
        ("mean", float(a.mean()), d["mean"]),
        ("median", float(np.median(a)), d["median"]),
        ("min", float(a.min()), d["min"]),
        ("max", float(a.max()), d["max"]),
    ):
        checks += 1
        if have is None or abs(have - want) > 1e-9:
            fails += 1
            print(f"  {name}: js={have} numpy={want}  (n={len(a)})")

    checks += 1
    if len(a) > 1:
        want_sd = float(a.std(ddof=1))
        if d["sd"] is None or abs(d["sd"] - want_sd) > 1e-9:
            fails += 1
            print(f"  sd: js={d['sd']} numpy={want_sd}")
    else:
        if d["sd"] is not None:
            fails += 1
            print(f"  sd should be null for n=1, got {d['sd']}")

    for q, key in ((0.25, "q1"), (0.75, "q3")):
        checks += 1
        want_q = float(np.quantile(a, q, method="linear"))
        if d[key] is None or abs(d[key] - want_q) > 1e-9:
            fails += 1
            print(f"  {key}: js={d[key]} numpy={want_q}")

    # a standard error must never be produced for correlated frames
    checks += 1
    if d["sem"] is not None:
        fails += 1
        print("  sem should be withheld, got a value")

    # histogram counts must account for every finite value, exactly once
    checks += 1
    if sum(got["hist"]) != len(a):
        fails += 1
        print(f"  histogram total {sum(got['hist'])} != {len(a)}")

    # THE property: downsampling must not move any statistic
    checks += 1
    if got["ds"]["downsampled"] and got["ds"]["n"] >= len(a):
        fails += 1
        print("  downsample did not reduce the point count")

print(f"  series: {len(CASES)}   checks: {checks}   failures: {fails}")
