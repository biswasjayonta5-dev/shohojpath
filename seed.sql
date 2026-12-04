-- Starter subjects (names from the project brief). Chapters are intentionally
-- NOT seeded: add them from the admin dashboard after checking the current
-- NCTB textbooks, so no chapter names are invented here.
insert into public.subjects (name, slug, student_group, icon, sort_order) values
  ('বাংলা ১ম পত্র', 'bangla-1st', 'common', 'book', 1),
  ('বাংলা ২য় পত্র', 'bangla-2nd', 'common', 'book-text', 2),
  ('English 1st Paper', 'english-1st', 'common', 'languages', 3),
  ('English 2nd Paper', 'english-2nd', 'common', 'spell-check', 4),
  ('গণিত', 'math', 'common', 'calculator', 5),
  ('উচ্চতর গণিত', 'higher-math', 'optional', 'sigma', 6),
  ('পদার্থবিজ্ঞান', 'physics', 'science', 'atom', 7),
  ('রসায়ন', 'chemistry', 'science', 'flask', 8),
  ('জীববিজ্ঞান', 'biology', 'science', 'leaf', 9),
  ('বাংলাদেশ ও বিশ্বপরিচয়', 'bgs', 'common', 'globe', 10),
  ('তথ্য ও যোগাযোগ প্রযুক্তি', 'ict', 'common', 'monitor', 11),
  ('ধর্ম ও নৈতিক শিক্ষা', 'religion', 'common', 'heart', 12)
on conflict (slug) do nothing;
