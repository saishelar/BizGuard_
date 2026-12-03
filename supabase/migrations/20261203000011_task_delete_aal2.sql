-- Deleting a task is a sensitive action: like documents and evidence, it needs a session that
-- passed two-step verification. The API also checks this (requireAal2 on DELETE /api/tasks/:id).
create policy delete_requires_aal2 on public.task as restrictive for delete to authenticated
    using (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2');
