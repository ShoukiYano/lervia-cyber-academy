# SOC当番の端末実技

[同時多発アラート当番](http://127.0.0.1:3300/v2#soc-duty)で「端末練習用に時計を遅くする」を選ぶと、実時間4秒が演習時間1秒になります。早送りはどちらの設定でも全案件を15秒進めます。

「月末の決済窓口」→「当番を開始」→ A-102 →「端末で手動対応」で Blackout を開きます。以下の soc は教材専用の命令で、ブラウザ内の仮想端末から当番の状態を変更します。実際のOSや外部ネットワークは操作しません。

## 調査

```text
soc help
cat sensor.log
cat business.log
cat route.log
cat runbook.txt
```

1. 同じ TX 番号がある警報と業務記録を探します。各行の先頭にある e と b で始まる番号を使って `soc preserve e123 b876` の形式で保全します。番号は演習ごとに変わります。保全した時点の記録は `cat evidence.txt` で再確認できます。
2. サービス名、原因、業務への影響を照合します。対策表は各行が「原因 / 復旧策 / 予防策」の順です。承認作業なら `soc dismiss approved`、監視点だけの異常なら `soc dismiss monitor` で誤検知として完了します。
3. 実害がある場合は `soc diagnose サービス名 原因 優先度`。全体停止・誤配信は p1、部分障害は p2、冗長性の低下は p3 を指定します。原因を確定すると、その案件は最後まで端末で担当します。別の案件では対応班を使えます。

## 復旧と再発防止

- `soc isolate サービス名` で受付を停止し、それ以上の波及を抑えます。構成図の45秒間の一時隔離とは別に、手動の復旧まで続きます。
- `soc repair 復旧策` で復旧を開始します。起動には演習時間で6秒かかります。
- `soc status` の queue に波及先がある場合は、先頭から `soc reconcile サービス名` で1件ずつ照合します。空ならそのまま次へ進めます。
- `soc verify` で業務疎通を確認します。起動完了後60秒以内に `soc prevent 予防策` を適用してください。予防策なしで期限を迎えると再発し、再隔離が必要です。
- `soc close` で対応を記録し、当番の判定画面に戻ります。手動で1件の実害を復旧し予防策まで完了すると、Certification の Linux Administrator 追加実技に合格します。修了証の条件は従来どおりです。

<details>
<summary>月末の決済窓口 A-102 の復旧例</summary>

保全後、台帳の空き容量と全窓口の決済停止を確認し、次の順で操作します。

```text
soc diagnose postgres space p1
soc isolate postgres
soc repair expand
```

起動完了後、`soc status` で queue を確認します。例えば orders が先頭なら `soc reconcile orders` を実行します。未照合がなくなったら次の操作で完了です。

```text
soc verify
soc prevent capacity
soc close
```

</details>

