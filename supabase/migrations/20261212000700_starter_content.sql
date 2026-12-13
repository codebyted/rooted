-- Rooted · 0700 · Starter library: reading plans and Bible studies.
-- Editorial content written for Rooted. Administrators can edit, unpublish or archive
-- any of it from the admin area. Scripture text itself comes from bible_verses.

do $$
declare
  v_plan uuid;
  v_study uuid;
  r record;
begin
  ----------------------------------------------------------------------------
  -- Plan 1: Foundations
  ----------------------------------------------------------------------------
  insert into public.reading_plans (slug, title, summary, description, category, status, created_by)
  values ('foundations-7-days-with-jesus', 'Foundations: 7 Days with Jesus',
    'A gentle first week walking through who Jesus is and what it means to follow him.',
    'Whether you are new to faith or returning after a season away, this week-long plan walks through seven foundational passages about Jesus: who he is, how he calls us, how he teaches us to pray, and the love that holds us. Each day is short enough to read in a few quiet minutes.',
    'Getting started', 'published', null)
  returning id into v_plan;

  insert into public.reading_plan_days (plan_id, day_number, title, book_id, chapter_start, verse_start, chapter_end, verse_end, reflection_prompt) values
    (v_plan, 1, 'The Word became flesh', 43, 1, 1, 1, 18, 'What does it mean to you that God chose to come close and live among us?'),
    (v_plan, 2, 'Follow me', 41, 1, 14, 1, 20, 'What might Jesus be inviting you to leave behind in order to follow him more closely?'),
    (v_plan, 3, 'The upside-down blessings', 40, 5, 1, 5, 16, 'Which of the Beatitudes speaks most to your season of life right now?'),
    (v_plan, 4, 'Learning to pray', 40, 6, 5, 6, 15, 'Pray the Lord''s Prayer slowly today. Which line do you want to linger on?'),
    (v_plan, 5, 'The father who runs', 42, 15, 11, 15, 32, 'Where do you see yourself in this story: the younger son, the older son, or somewhere in between?'),
    (v_plan, 6, 'Abide in me', 43, 15, 1, 15, 17, 'What would it look like to "remain" in Jesus during an ordinary day this week?'),
    (v_plan, 7, 'Nothing can separate us', 45, 8, 31, 8, 39, 'Name one fear you carry. How does this passage speak to it?');

  ----------------------------------------------------------------------------
  -- Plan 2: The Gospel of John in 21 days
  ----------------------------------------------------------------------------
  insert into public.reading_plans (slug, title, summary, description, category, status, created_by)
  values ('gospel-of-john-in-21-days', 'The Gospel of John in 21 Days',
    'One chapter a day through the Gospel written "so that you may believe."',
    'John wrote his Gospel so that readers would believe that Jesus is the Messiah and find life in his name (John 20:31). Read one chapter each day for three weeks. Notice the signs Jesus performs, the conversations he has, and the many "I am" statements that reveal who he is.',
    'Gospels', 'published', null)
  returning id into v_plan;

  for r in select * from (values
    (1,'In the beginning was the Word'),(2,'Water into wine'),(3,'Born from above'),(4,'Living water'),
    (5,'The healing at the pool'),(6,'The bread of life'),(7,'Rivers of living water'),(8,'The light of the world'),
    (9,'Seeing clearly'),(10,'The good shepherd'),(11,'The resurrection and the life'),(12,'The hour has come'),
    (13,'The servant''s towel'),(14,'The way, the truth and the life'),(15,'The true vine'),(16,'The Spirit of truth'),
    (17,'Jesus prays for us'),(18,'Arrest and denial'),(19,'It is finished'),(20,'The empty tomb'),(21,'Breakfast by the sea')
  ) as t(ch, title) loop
    insert into public.reading_plan_days (plan_id, day_number, title, book_id, chapter_start, reflection_prompt)
    values (v_plan, r.ch, r.title, 43, r.ch, 'What does this chapter show you about who Jesus is?');
  end loop;

  ----------------------------------------------------------------------------
  -- Plan 3: Psalms for anxious seasons
  ----------------------------------------------------------------------------
  insert into public.reading_plans (slug, title, summary, description, category, status, created_by)
  values ('psalms-for-anxious-seasons', 'Psalms for Anxious Seasons',
    'Ten psalms that give words to worry and point us back to God''s steady care.',
    'The Psalms are honest prayers. They do not pretend that life is easy, yet they keep turning toward God. Over ten days, read one psalm slowly, perhaps aloud, and let it become your own prayer. If a day is hard, it is okay to read the same psalm again.',
    'Peace', 'published', null)
  returning id into v_plan;

  insert into public.reading_plan_days (plan_id, day_number, title, book_id, chapter_start, verse_start, chapter_end, verse_end, reflection_prompt) values
    (v_plan, 1, 'The Lord is my shepherd', 19, 23, null, null, null, 'Where do you need to be led beside still waters today?'),
    (v_plan, 2, 'Whom shall I fear?', 19, 27, null, null, null, 'What would it mean to "wait for the Lord" in your current situation?'),
    (v_plan, 3, 'Taste and see', 19, 34, null, null, null, 'Recall a time God was near to you when you were brokenhearted.'),
    (v_plan, 4, 'Do not fret', 19, 37, 1, 37, 11, 'What worry could you entrust to God today?'),
    (v_plan, 5, 'Be still', 19, 46, null, null, null, 'Spend two minutes in silence. What do you notice?'),
    (v_plan, 6, 'My soul waits in silence', 19, 62, null, null, null, 'What are you tempted to rest your hope in besides God?'),
    (v_plan, 7, 'Under his wings', 19, 91, null, null, null, 'Which image of God''s protection in this psalm comforts you most?'),
    (v_plan, 8, 'Forget not his benefits', 19, 103, null, null, null, 'List five of God''s kindnesses to you this week.'),
    (v_plan, 9, 'My help comes from the Lord', 19, 121, null, null, null, 'Where are you looking for help? Pray this psalm over that place.'),
    (v_plan, 10, 'Fearfully and wonderfully made', 19, 139, null, null, null, 'How does it feel to be fully known and still fully loved?');

  ----------------------------------------------------------------------------
  -- Bible studies
  ----------------------------------------------------------------------------
  for r in select * from (values
    (1, 'Abiding in the Vine', 'Abiding', 'Discipleship', 43, 15, 1, 15, 11, 'John 15:5',
     'On the night before his death, Jesus gave his friends a picture they could carry with them: a vine and its branches. Fruitfulness in the Christian life does not come from straining harder but from staying connected. Read slowly and notice how often Jesus uses the word "remain."',
     array['What does it look like for a branch to "remain" in the vine? What might that look like in your daily routine?',
           'Jesus speaks about pruning in verse 2. Where have you experienced God''s pruning, and what grew afterward?',
           'Verse 11 says Jesus wants his joy to be in us. How is joy connected to abiding?',
           'Choose one simple practice this week that would help you stay connected to Jesus.']),
    (2, 'The Lord Is My Shepherd', 'Trust', 'Psalms', 19, 23, 1, 23, 6, 'Psalm 23:1',
     'Psalm 23 is one of the most loved passages in Scripture because it speaks to every season, from green pastures to the darkest valley. David, once a shepherd himself, describes God as the one who provides, guides, restores and stays with us.',
     array['Which line of this psalm do you most need to hear today, and why?',
           'The psalm moves from talking about God ("he leads me") to talking to God ("you are with me") in verse 4. What changes in that shift?',
           'Where are you walking through a "valley" right now, or where is someone you love?',
           'What would it look like to trust God''s goodness and mercy to follow you this week?']),
    (3, 'Do Not Be Anxious', 'Peace', 'Anxiety and peace', 50, 4, 4, 4, 9, 'Philippians 4:6–7',
     'Paul wrote these words from prison, yet they overflow with joy and peace. He does not dismiss anxiety; he gives a pathway through it: prayer, thanksgiving, and a mind set on what is true and lovely. The result is a peace that guards our hearts.',
     array['What is weighing on your heart today? Write it down as a prayer.',
           'Why do you think Paul pairs requests with thanksgiving?',
           'Verse 8 lists what to think about. Which of these could you intentionally focus on this week?',
           'Peace "guards" our hearts in verse 7. What does that image suggest to you?']),
    (4, 'The Father Who Runs', 'Grace', 'Parables', 42, 15, 11, 15, 32, 'Luke 15:20',
     'Jesus told this story to people who were grumbling that he welcomed sinners. It is a story about two sons who both need grace and a father whose love surprises everyone. Pay attention to the father''s actions.',
     array['What surprises you about the father''s response when the younger son returns?',
           'In what ways can you relate to the older son?',
           'What does this parable reveal about how God sees you when you return to him?',
           'Is there someone you need to welcome home, or forgive, the way the father did?']),
    (5, 'Teach Us to Pray', 'Prayer', 'Prayer', 40, 6, 5, 6, 15, 'Matthew 6:9–10',
     'Jesus'' disciples watched him pray and wanted to learn. In the Sermon on the Mount he gives a simple pattern that begins with God''s name and kingdom before moving to our needs, our forgiveness and our protection.',
     array['Jesus warns against praying to be seen by others. What helps you pray honestly and privately?',
           'What does it mean to you to call God "Our Father"?',
           'Which part of this prayer comes most naturally to you? Which is hardest?',
           'Write your own prayer this week using the shape of the Lord''s Prayer.']),
    (6, 'The Fruit of the Spirit', 'Character', 'Holy Spirit', 48, 5, 16, 5, 26, 'Galatians 5:22–23',
     'Paul contrasts two ways of living: one driven by our own desires and one led by the Spirit. The fruit of the Spirit is not a checklist to achieve but a harvest that grows as we walk with God.',
     array['Which fruit of the Spirit do you see growing in your life?',
           'Which one do you most long for God to grow in you?',
           'What does it mean in practical terms to "keep in step with the Spirit"?',
           'Who in your life displays this fruit well? What can you learn from them?']),
    (7, 'Love Is Patient', 'Love', 'Relationships', 46, 13, 1, 13, 13, '1 Corinthians 13:4',
     'Often read at weddings, this chapter was first written to a divided church that prized impressive spiritual gifts. Paul reminds them that without love even the most remarkable abilities count for nothing.',
     array['Read verses 4–7 and replace "love" with your own name. Where do you sense God inviting growth?',
           'Why do you think Paul says love is greater than faith and hope?',
           'Think of a relationship that is difficult right now. Which description of love could guide your next step?',
           'How has God shown you this kind of patient, kind love?']),
    (8, 'Faith That Works', 'Faith', 'Christian living', 59, 2, 14, 2, 26, 'James 2:17',
     'James writes with practical urgency. Real faith is never only words: it shows up in how we treat people in need. This is not about earning God''s love but about the living fruit of trusting him.',
     array['How would you explain the relationship between faith and good deeds in your own words?',
           'James uses examples of everyday needs in verses 15–16. Who around you has a practical need?',
           'What keeps us from putting our faith into action?',
           'What is one concrete act of love you can do this week?']),
    (9, 'Strength for the Weary', 'Strength', 'Hope', 23, 40, 27, 40, 31, 'Isaiah 40:31',
     'Isaiah spoke to people who felt forgotten in exile. "My way is hidden from the Lord," they said. God responds with a reminder of who he is: the everlasting Creator who never grows tired and who gives strength to the weak.',
     array['Have you ever felt that your situation is hidden from God? What helped?',
           'What do you learn about God''s character in verses 28–29?',
           'What does it look like to "wait on the Lord" practically?',
           'Where do you need renewed strength this week?']),
    (10, 'Renewing the Mind', 'Transformation', 'Christian living', 45, 12, 1, 12, 8, 'Romans 12:2',
     'After eleven chapters celebrating God''s mercy, Paul turns to how we respond: offering our whole lives as worship. Transformation happens as our minds are renewed, and as we take our place within the body of Christ.',
     array['What does it mean to offer your body as a "living sacrifice" in everyday life?',
           'In what ways do you feel pressure to conform to the pattern of the world?',
           'What practices help renew your mind?',
           'Verses 4–8 describe different gifts. What gifts has God given you to serve others?']),
    (11, 'The Armor of God', 'Spiritual strength', 'Spiritual growth', 49, 6, 10, 6, 20, 'Ephesians 6:10',
     'Paul uses the image of a Roman soldier to describe how believers stand firm. Each piece of armor is something God provides: truth, righteousness, peace, faith, salvation and his Word, all held together by prayer.',
     array['Which piece of the armor do you most need to "put on" in this season?',
           'Why do you think Paul ends this passage with prayer?',
           'What does it mean that our struggle is not against flesh and blood?',
           'How can you help someone else stand firm this week?']),
    (12, 'Trust in the Lord', 'Wisdom', 'Wisdom', 20, 3, 1, 3, 12, 'Proverbs 3:5–6',
     'Proverbs presents wisdom as a way of life that begins with reverence for God. These verses invite wholehearted trust rather than reliance on our own understanding, along with generosity and humility.',
     array['Where are you tempted to lean on your own understanding right now?',
           'What does it look like to acknowledge God "in all your ways"?',
           'How do verses 9–10 connect generosity with trust?',
           'How do you usually respond to God''s correction (verses 11–12)?']),
    (13, 'Hope in Lament', 'Hope', 'Suffering', 25, 3, 19, 3, 33, 'Lamentations 3:22–23',
     'Lamentations is a book of grief written after Jerusalem fell. Yet right in the middle of the sorrow comes one of Scripture''s brightest confessions: God''s mercies are new every morning. Lament and hope can live side by side.',
     array['Why do you think Scripture includes honest expressions of grief?',
           'What shifts in the writer''s perspective in verses 21–24?',
           'Where do you need to see God''s mercies as new this morning?',
           'Write a short prayer of lament that ends with a statement of hope.']),
    (14, 'Go and Make Disciples', 'Mission', 'Mission', 40, 28, 16, 28, 20, 'Matthew 28:19–20',
     'The Gospel of Matthew closes on a mountain with a commission and a promise. Jesus sends his followers to make disciples of all nations, and he promises to be with them always, to the very end of the age.',
     array['Verse 17 says some worshipped but some doubted. What does it mean to you that Jesus still sent them?',
           'What does it look like to make disciples in your everyday relationships?',
           'How does Jesus'' promise in verse 20 change the way you think about sharing your faith?',
           'Who is one person you could encourage in their walk with God this week?'])
  ) as t(pos, title, theme, topic, book_id, cs, vs, ce, ve, key_verse, intro, questions) loop
    insert into public.bible_studies (title, theme, topic, book_id, chapter_start, verse_start, chapter_end, verse_end,
                                      introduction, key_verse, position, status, created_by)
    values (r.title, r.theme, r.topic, r.book_id, r.cs, r.vs, r.ce, r.ve, r.intro, r.key_verse, r.pos, 'published', null)
    returning id into v_study;

    insert into public.bible_study_questions (study_id, position, question)
    select v_study, (q.ord - 1)::smallint, q.question
    from unnest(r.questions) with ordinality as q(question, ord);
  end loop;
end;
$$;
