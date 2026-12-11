-- Multiple active Department Heads may share the same department and gender section.
-- Remove the legacy constraint safely on databases where it was already created.
DROP INDEX IF EXISTS public.idx_profiles_unique_active_section_head;
