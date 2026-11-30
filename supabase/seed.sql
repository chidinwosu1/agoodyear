-- Shared scripture library (KJV excerpts as quoted in The Good Year planner).
-- Devotionals are intentionally NOT seeded: add the author's original manuscripts only (see docs/CONTENT.md).
insert into public.scriptures (reference, text, translation, tags) values
  ('Ephesians 2:10', 'For we are his workmanship, created in Christ Jesus unto good works.', 'KJV', array['purpose', 'identity']::text[]),
  ('Psalm 37:23', 'The steps of a good man are ordered by the LORD.', 'KJV', array['guidance', 'reflection']::text[]),
  ('Proverbs 16:3', 'Commit thy works unto the LORD, and thy thoughts shall be established.', 'KJV', array['planning', 'work']::text[]),
  ('Psalm 32:8', 'I will instruct thee and teach thee in the way which thou shalt go.', 'KJV', array['guidance', 'relationships']::text[]),
  ('Ecclesiastes 3:1', 'To every thing there is a season, and a time to every purpose under the heaven.', 'KJV', array['seasons', 'career', 'priorities']::text[]),
  ('Proverbs 3:5', 'Trust in the LORD with all thine heart.', 'KJV', array['trust', 'priorities']::text[]),
  ('Proverbs 3:6', 'In all thy ways acknowledge him, and he shall direct thy paths.', 'KJV', array['guidance', 'focus']::text[]),
  ('Proverbs 19:21', 'The counsel of the LORD, that shall stand.', 'KJV', array['accountability', 'counsel']::text[]),
  ('Philippians 4:13', 'I can do all things through Christ which strengtheneth me.', 'KJV', array['strength', 'health']::text[]),
  ('Galatians 6:9', 'Let us not be weary in well doing.', 'KJV', array['perseverance', 'reflection']::text[]),
  ('Matthew 19:26', 'With God all things are possible.', 'KJV', array['faith', 'vision']::text[]),
  ('Habakkuk 2:2', 'Write the vision, and make it plain upon tables.', 'KJV', array['vision', 'planning']::text[]),
  ('Matthew 6:33', 'Seek ye first the kingdom of God, and his righteousness.', 'KJV', array['priorities', 'spiritual']::text[]),
  ('1 Corinthians 15:58', 'Be ye steadfast, unmoveable, always abounding in the work of the Lord.', 'KJV', array['perseverance', 'work']::text[]),
  ('Psalm 138:8', 'The LORD will perfect that which concerneth me.', 'KJV', array['trust', 'growth']::text[]),
  ('Psalm 37:4', 'Delight thyself also in the LORD; and he shall give thee the desires of thine heart.', 'KJV', array['desires', 'wishlist']::text[]);
