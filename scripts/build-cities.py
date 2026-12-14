"""Create the offline city index from a local GeoNames cities1000.zip."""
import sys
from pathlib import Path
from zipfile import ZipFile

destination = Path(__file__).resolve().parents[1] / 'extension/assets/cities.tsv'
places = []
with ZipFile(sys.argv[1]) as source, source.open('cities1000.txt') as rows:
    for row in rows:
        fields = row.decode('utf-8').split('\t')
        name, lat, lon, code, country = (fields[i] for i in (1, 4, 5, 7, 8))
        if code in {'PPLX', 'PPLH', 'PPLCH', 'PPLQ', 'PPLW'} or len(country) != 2:
            continue
        places.append((float(lat), float(lon), country, name))

with destination.open('w', encoding='utf-8', newline='\n') as out:
    for lat, lon, country, name in sorted(places):
        out.write(f'{lat:.4f}\t{lon:.4f}\t{country}\t{name}\n')
