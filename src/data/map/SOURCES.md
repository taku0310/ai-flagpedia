# 地図データの取得元

`countries.json` は Natural Earth の国境データから作った変換結果です。

- データ: Natural Earth「Admin 0 – Countries」1:50m
- 取得元: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson
- 版: v5.1.2
- ライセンス: パブリックドメイン（https://www.naturalearthdata.com/about/terms-of-use/）
- 係争地の扱い: Natural Earth の標準版（ISO_A2_EH など）をそのまま使います。たとえば北方領土を含む形はロシアです。

## 作り直す手順

1. 上の URL のファイルを `.cache/natural-earth/ne_50m_admin_0_countries.geojson` に置く（`.cache/` は git 管理外。元ファイルはコミットしない）
2. `npm run map:build` を実行する（`scripts/map/build-map.mjs` が mapshaper で簡略化し、座標を小数2桁に丸めて `countries.json` に書く）
