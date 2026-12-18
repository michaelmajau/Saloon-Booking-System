BEGIN;

CREATE TABLE public.business_members (
    membership_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL
        REFERENCES public.businesses(business_id)
        ON DELETE RESTRICT,

    user_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE RESTRICT,

    role TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'active',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT business_members_role_check
        CHECK (role IN ('owner', 'admin', 'staff')),

    CONSTRAINT business_members_status_check
        CHECK (status IN ('active', 'invited', 'suspended', 'inactive')),

    CONSTRAINT business_members_unique
        UNIQUE (business_id, user_id)
);

CREATE INDEX idx_business_members_user_id
ON public.business_members(user_id);

CREATE INDEX idx_business_members_business_status
ON public.business_members(business_id, status);

ALTER TABLE public.business_members
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.business_members
FROM anon, authenticated, PUBLIC;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.business_members TO service_role;

COMMIT;