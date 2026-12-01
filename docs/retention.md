# 保管期間と削除の手順

方針: **退部した人は匿名化する**。成績はチームの記録として残し、名前と連絡先は消す。本人から完全な削除を求められたときだけ、本人と相談して成績ごと消すか決める。

## 保管期間

| データ | 期間 | 方法 |
|---|---|---|
| 選手の名前、背番号 | 退部から1か月以内に匿名化 | 手順A |
| 成績、試合 | 残す（名前は匿名） | — |
| ログインのアカウント、プロフィール | 退会から1か月以内に削除 | 手順B |
| アバター画像 | アカウントと同時に削除 | 手順B |
| アクセス権（user_access） | 退部と同時に削除 | 手順A、B |
| お問い合わせ | 対応済みから6か月 | `select public.purge_old_contact_messages();` |
| バックアップ | 新しい3世代（約3か月）。削除した人は、古い世代が入れ替わるまで残る | `docs/backup.md` |

本人から「消して」と言われたら、**1か月以内**に対応して、完了を伝える。

## 手順A: 選手の匿名化（退部）

1. 選手のIDを調べる（SQL Editor）。

   ```sql
   select id, name, jersey_number from public.players where name ilike '%名前の一部%';
   ```

2. 匿名化する。名前が `Former player #ID` になり、背番号が消え、アーカイブ済みになり、その選手に結びついたアクセス権が消える。

   ```sql
   select public.anonymize_player(123);
   ```

3. 試合のメモと成績のメモに、その人の名前が書かれていないか探す。

   ```sql
   select id, game_date, memo from public.games where memo ilike '%名前の一部%';
   select id, game_id, note from public.batting_game_stats where note ilike '%名前の一部%';
   select id, game_id, note from public.pitching_game_stats where note ilike '%名前の一部%';
   ```

   見つかったら手で書き直す。

## 手順B: アカウントの削除（退会）

1. アクセス権と、その人のお問い合わせを消す。

   ```sql
   select public.remove_member_access('メールアドレス');
   ```

2. Supabase の **Authentication → Users** で、その人を削除する（プロフィールも一緒に消える）。
3. **Storage → avatars** で、その人のユーザーIDのフォルダを削除する。
4. 手順Aも、その人が選手だった場合は行う。

管理用のアカウントは、この関数では消せない。

## 注意

- `anonymize_player` と `remove_member_access` は、管理者だけが実行できる。SQLは `supabase/history/member-removal.sql`。
- 選手のアーカイブ済みの表示は、重複した読み取りルールのせいで、**ログインなしでも読めてしまう**。そのため、「アーカイブ」だけでは名前は隠れない。名前を隠すのは匿名化。
- 実行の記録（いつ、誰を、何をしたか）を、日付とIDだけで残してもよい。名前は書かない。

## 更新のルール

- 保管期間を変えたら、この表と `docs/data-inventory.md` を同じ日に更新する。
