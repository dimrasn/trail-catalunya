#!/usr/bin/env python3
"""
Free fallback for the "New town" runbook when no GOOGLE_MAPS_API_KEY is set
(added 2026-12-12 for the 2027 calendar). Never overwrites an existing town.

  python3 scripts/compute-drive-times-osrm.py Town1 "Town 2" ...   # dry run: prints the report
  python3 scripts/compute-drive-times-osrm.py --write Town1 ...    # also writes data/towns-*.json

1. Geocode each town with OpenStreetMap Nominatim (Catalonia, Spain), 1 request/s.
2. Route Plaça Glòries -> town with the public OSRM router (free-flow driving).
3. Calibrate: OSRM runs faster than Google's Distance Matrix (used for every
   existing town). Route CALIB_N existing towns, fit the median Google/OSRM ratio,
   report the error, and refuse to write if the median absolute error > 10%.
Both services are free and rate-limited; this sends ~2 requests per town.
"""
import json, subprocess, sys, time, statistics, urllib.parse
from pathlib import Path

ROOT = Path(__file__).parent.parent
GEO = ROOT / "data/towns-geocoded.json"
DRIVE = ROOT / "data/towns-drive-times.json"
ORIGIN = (41.4036, 2.1868)  # Plaça Glòries — same origin as compute-drive-times.py
UA = "trailraces.cat drive-time fallback (https://trailraces.cat)"
CALIB_N = 30
MAX_MEDIAN_ERR = 0.10

def get(url):
    # curl, not urllib: macOS's system Python links an SSL library that fails
    # the handshake with router.project-osrm.org.
    out = subprocess.run(["curl", "-sS", "--fail", "--max-time", "20", "-A", UA, url],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)

def geocode(town):
    q = urllib.parse.urlencode({"q": f"{town}, Catalunya, Spain", "format": "json", "limit": 1, "countrycodes": "es"})
    res = get(f"https://nominatim.openstreetmap.org/search?{q}")
    time.sleep(1.1)
    if not res: return None
    lat, lng = float(res[0]["lat"]), float(res[0]["lon"])
    # Catalonia bounding box — reject a homonym elsewhere in Spain.
    if not (40.4 <= lat <= 42.95 and 0.1 <= lng <= 3.4): return None
    return round(lat, 4), round(lng, 4), res[0].get("display_name", "")

def osrm_minutes(lat, lng):
    url = f"https://router.project-osrm.org/route/v1/driving/{ORIGIN[1]},{ORIGIN[0]};{lng},{lat}?overview=false"
    res = get(url)
    time.sleep(1.1)
    if res.get("code") != "Ok": return None
    return res["routes"][0]["duration"] / 60

def main():
    args = [a for a in sys.argv[1:] if a != "--write"]
    write = "--write" in sys.argv
    geo, drive = json.loads(GEO.read_text()), json.loads(DRIVE.read_text())
    # Calibration sample: spread over the drive-time range.
    known = sorted((t for t in drive if drive[t] is not None and t in geo), key=lambda t: drive[t])
    step = max(1, len(known) // CALIB_N)
    sample = known[::step][:CALIB_N]
    ratios = []
    for t in sample:
        m = osrm_minutes(geo[t]["lat"], geo[t]["lng"])
        if m: ratios.append(drive[t] / m)
    k = statistics.median(ratios)
    errs = sorted(abs(r / k - 1) for r in ratios)
    med_err, p90 = statistics.median(errs), errs[int(len(errs) * 0.9) - 1]
    print(f"calibration: {len(ratios)} known towns, Google/OSRM factor {k:.3f}, "
          f"median abs error {med_err:.1%}, p90 {p90:.1%}")
    if med_err > MAX_MEDIAN_ERR:
        sys.exit(f"REFUSED: median error {med_err:.1%} > {MAX_MEDIAN_ERR:.0%} — do not publish these drive times")
    out = []
    for town in args:
        if town in drive and drive[town] is not None:
            print(f"skip   {town}: already has {drive[town]} min"); continue
        g = geocode(town)
        if not g:
            print(f"MISS   {town}: no Catalan geocode — leave as drive TBD"); continue
        m = osrm_minutes(g[0], g[1])
        if not m:
            print(f"MISS   {town}: no route"); continue
        mins = round(m * k)
        out.append((town, g, mins))
        print(f"ok     {town}: {mins} min  ({g[0]},{g[1]})  {g[2][:70]}")
    if write and out:
        for town, g, mins in out:
            geo[town] = {"lat": g[0], "lng": g[1]}
            drive[town] = mins
        GEO.write_text(json.dumps(dict(sorted(geo.items())), ensure_ascii=False, indent=2) + "\n")
        DRIVE.write_text(json.dumps(dict(sorted(drive.items())), ensure_ascii=False, indent=2) + "\n")
        print(f"wrote {len(out)} towns")

if __name__ == "__main__":
    main()
