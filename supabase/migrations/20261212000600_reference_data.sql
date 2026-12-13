-- Rooted · 0600 · Reference data required in every environment.
-- Verse text itself is loaded with `npm run bible:import` (see docs/BIBLE_CONTENT.md).

insert into public.bible_translations (id, name, language, license, source_url, attribution, is_default) values
  ('BSB', 'Berean Standard Bible', 'en',
   'Public domain (dedicated to the public domain on 30 April 2023).',
   'https://berean.bible',
   'The Holy Bible, Berean Standard Bible, BSB. This text of God''s Word has been dedicated to the public domain.',
   true),
  ('KJV', 'King James Version', 'en',
   'Public domain in most countries. In the United Kingdom the text is subject to Crown letters patent.',
   'https://github.com/scrollmapper/bible_databases',
   'King James Version (1769 Oxford edition).',
   false);

insert into public.bible_books (id, name, slug, abbreviation, testament, chapter_count) values
  (1,'Genesis','genesis','Gen','OT',50),(2,'Exodus','exodus','Exod','OT',40),(3,'Leviticus','leviticus','Lev','OT',27),
  (4,'Numbers','numbers','Num','OT',36),(5,'Deuteronomy','deuteronomy','Deut','OT',34),(6,'Joshua','joshua','Josh','OT',24),
  (7,'Judges','judges','Judg','OT',21),(8,'Ruth','ruth','Ruth','OT',4),(9,'1 Samuel','1-samuel','1 Sam','OT',31),
  (10,'2 Samuel','2-samuel','2 Sam','OT',24),(11,'1 Kings','1-kings','1 Kgs','OT',22),(12,'2 Kings','2-kings','2 Kgs','OT',25),
  (13,'1 Chronicles','1-chronicles','1 Chr','OT',29),(14,'2 Chronicles','2-chronicles','2 Chr','OT',36),(15,'Ezra','ezra','Ezra','OT',10),
  (16,'Nehemiah','nehemiah','Neh','OT',13),(17,'Esther','esther','Esth','OT',10),(18,'Job','job','Job','OT',42),
  (19,'Psalms','psalms','Ps','OT',150),(20,'Proverbs','proverbs','Prov','OT',31),(21,'Ecclesiastes','ecclesiastes','Eccl','OT',12),
  (22,'Song of Songs','song-of-songs','Song','OT',8),(23,'Isaiah','isaiah','Isa','OT',66),(24,'Jeremiah','jeremiah','Jer','OT',52),
  (25,'Lamentations','lamentations','Lam','OT',5),(26,'Ezekiel','ezekiel','Ezek','OT',48),(27,'Daniel','daniel','Dan','OT',12),
  (28,'Hosea','hosea','Hos','OT',14),(29,'Joel','joel','Joel','OT',3),(30,'Amos','amos','Amos','OT',9),
  (31,'Obadiah','obadiah','Obad','OT',1),(32,'Jonah','jonah','Jonah','OT',4),(33,'Micah','micah','Mic','OT',7),
  (34,'Nahum','nahum','Nah','OT',3),(35,'Habakkuk','habakkuk','Hab','OT',3),(36,'Zephaniah','zephaniah','Zeph','OT',3),
  (37,'Haggai','haggai','Hag','OT',2),(38,'Zechariah','zechariah','Zech','OT',14),(39,'Malachi','malachi','Mal','OT',4),
  (40,'Matthew','matthew','Matt','NT',28),(41,'Mark','mark','Mark','NT',16),(42,'Luke','luke','Luke','NT',24),
  (43,'John','john','John','NT',21),(44,'Acts','acts','Acts','NT',28),(45,'Romans','romans','Rom','NT',16),
  (46,'1 Corinthians','1-corinthians','1 Cor','NT',16),(47,'2 Corinthians','2-corinthians','2 Cor','NT',13),
  (48,'Galatians','galatians','Gal','NT',6),(49,'Ephesians','ephesians','Eph','NT',6),(50,'Philippians','philippians','Phil','NT',4),
  (51,'Colossians','colossians','Col','NT',4),(52,'1 Thessalonians','1-thessalonians','1 Thess','NT',5),
  (53,'2 Thessalonians','2-thessalonians','2 Thess','NT',3),(54,'1 Timothy','1-timothy','1 Tim','NT',6),
  (55,'2 Timothy','2-timothy','2 Tim','NT',4),(56,'Titus','titus','Titus','NT',3),(57,'Philemon','philemon','Phlm','NT',1),
  (58,'Hebrews','hebrews','Heb','NT',13),(59,'James','james','Jas','NT',5),(60,'1 Peter','1-peter','1 Pet','NT',5),
  (61,'2 Peter','2-peter','2 Pet','NT',3),(62,'1 John','1-john','1 John','NT',5),(63,'2 John','2-john','2 John','NT',1),
  (64,'3 John','3-john','3 John','NT',1),(65,'Jude','jude','Jude','NT',1),(66,'Revelation','revelation','Rev','NT',22);

insert into public.point_rules (key, label, description, points) values
  ('bible_reading', 'Daily Bible reading', 'Reading Scripture (habit or reading-plan day).', 10),
  ('study_reflection', 'Bible study reflection', 'Completing a Bible study with a written reflection.', 15),
  ('prayer', 'Personal prayer', 'Completing the prayer habit.', 10),
  ('journaling', 'Journaling', 'Writing a journal entry or completing the journaling habit.', 10),
  ('memorization', 'Scripture memorization', 'Completing the memorization habit.', 15),
  ('group_study', 'Group Bible study', 'Attending your group''s Bible study session.', 15),
  ('prayer_meeting', 'Prayer meeting', 'Attending your group''s prayer meeting.', 10);

insert into public.habit_definitions (key, name, description, icon, point_rule_key, default_position) values
  ('bible_reading', 'Bible reading', 'Read a passage of Scripture.', 'book-open', 'bible_reading', 1),
  ('prayer', 'Prayer', 'Spend unhurried time talking with God.', 'heart', 'prayer', 2),
  ('bible_study', 'Bible study', 'Go deeper with a study and its reflection questions.', 'notebook-pen', null, 3),
  ('journaling', 'Journaling', 'Write a reflection, a prayer or a note of gratitude.', 'pen-line', 'journaling', 4),
  ('memorization', 'Scripture memorization', 'Practise a verse you are learning by heart.', 'brain', 'memorization', 5),
  ('teaching', 'Sermon or teaching', 'Listen to a sermon, teaching or podcast.', 'headphones', null, 6),
  ('group_meeting', 'Bible study meeting', 'Gather with your group or church community.', 'users', null, 7);

insert into public.achievements (key, name, description, icon, criteria, threshold, position) values
  ('first_journal', 'First Journal Entry', 'You wrote your first journal entry.', 'pen-line', 'journal_days', 1, 1),
  ('first_study', 'First Bible Study', 'You completed your first Bible study reflection.', 'book-open', 'study_completions', 1, 2),
  ('seven_days', 'Seven Days of Consistency', 'You showed up seven days in a row.', 'flame', 'participation_streak', 7, 3),
  ('first_group_study', 'First Group Gathering', 'You joined your group for a gathering.', 'users', 'group_study_attendance', 1, 4),
  ('first_plan', 'Reading Plan Completed', 'You finished a reading plan from beginning to end.', 'flag', 'plan_completions', 1, 5),
  ('memorization_10', 'Scripture Memorization Milestone', 'You practised Scripture memorization on ten days.', 'brain', 'memorization_days', 10, 6),
  ('active_participant', 'Active Group Participant', 'You took part in ten group gatherings.', 'heart-handshake', 'group_study_attendance', 10, 7),
  ('studies_10', 'Ten Studies Deep', 'You completed ten Bible study reflections.', 'library', 'study_completions', 10, 8),
  ('journal_month', 'First Month of Journaling', 'You wrote in your journal on thirty different days.', 'notebook', 'journal_days', 30, 9),
  ('thirty_days', 'A Month of Rhythm', 'You kept a thirty-day rhythm of spiritual practice.', 'sun', 'participation_streak', 30, 10);

insert into public.app_settings (key, value, description) values
  ('leaderboards_enabled', 'true', 'Show friendly, opt-in participation highlights inside groups.'),
  ('auto_allocation_enabled', 'true', 'Place newly onboarded members into the smallest active group automatically.');

insert into public.daily_verses (book_id, chapter, verse_start, verse_end, theme) values
  (19,46,10,10,'Stillness'),(25,3,22,23,'Faithfulness'),(20,3,5,6,'Trust'),(23,40,31,31,'Strength'),
  (40,11,28,30,'Rest'),(43,15,5,5,'Abiding'),(45,8,28,28,'Hope'),(50,4,6,7,'Peace'),(6,1,9,9,'Courage'),
  (19,23,1,3,'Provision'),(24,29,11,11,'Hope'),(47,5,17,17,'New life'),(48,5,22,23,'Fruitfulness'),
  (49,2,8,9,'Grace'),(58,11,1,1,'Faith'),(59,1,5,5,'Wisdom'),(62,1,9,9,'Forgiveness'),(19,119,105,105,'Guidance'),
  (23,41,10,10,'Comfort'),(33,6,8,8,'Faithful living'),(40,6,33,33,'Priorities'),(45,12,2,2,'Renewal'),
  (50,4,13,13,'Strength'),(51,3,23,23,'Work'),(52,5,16,18,'Gratitude'),(55,1,7,7,'Courage'),(19,27,1,1,'Confidence'),
  (19,34,18,18,'Comfort'),(19,37,4,5,'Delight'),(19,121,1,2,'Help'),(19,139,23,24,'Honesty'),(20,16,3,3,'Commitment'),
  (23,26,3,3,'Peace'),(36,3,17,17,'Belovedness'),(40,5,16,16,'Light'),(41,10,27,27,'Possibility'),(42,1,37,37,'Faith'),
  (43,3,16,16,'Love'),(43,14,27,27,'Peace'),(43,16,33,33,'Courage'),(45,5,8,8,'Love'),(45,15,13,13,'Hope'),
  (46,13,4,7,'Love'),(47,12,9,9,'Grace'),(48,6,9,9,'Perseverance'),(49,3,20,21,'Wonder'),(49,4,32,32,'Kindness'),
  (50,1,6,6,'Growth'),(51,3,15,15,'Peace'),(58,4,16,16,'Prayer'),(58,12,1,2,'Endurance'),(59,1,22,22,'Obedience'),
  (60,5,7,7,'Rest'),(62,4,19,19,'Love'),(66,21,5,5,'Renewal'),(19,51,10,10,'Renewal'),(19,103,2,4,'Gratitude'),
  (5,31,8,8,'Presence'),(4,6,24,26,'Blessing'),(16,8,10,10,'Joy');
