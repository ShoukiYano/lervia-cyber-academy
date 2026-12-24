insert into public.materials(title,kind,body,published) values
('標準入力','用語','コマンドがデータを受け取る入口。パイプの右側で左側の出力を受け取ります。',true),
('ログの読み方','チャプター','時刻、記録元、イベントの順に確認しましょう。',true)
on conflict(title) do nothing;
