-- Business phone number, collected in onboarding step 2 (business basics).
-- Stored in one format: +91 followed by 10 digits (the API normalises what people type).
-- Nullable so profiles created before this column stay valid; the API requires it for new saves.
alter table public.business_profile
    add column phone text check (phone is null or phone ~ '^\+91[1-9][0-9]{9}$');
