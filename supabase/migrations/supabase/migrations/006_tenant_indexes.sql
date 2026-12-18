BEGIN;

DO $$
DECLARE
    v_table TEXT;
BEGIN

    FOREACH v_table IN ARRAY ARRAY[
        'services',
        'staff',
        'appointments',
        'salon_settings',
        'business_expenses',
        'inventory_products',
        'inventory_movements',
        'pos_sales',
        'pos_sale_items',
        'walk_in_customers',
        'audit_logs',
        'staff_schedules',
        'staff_breaks',
        'staff_services',
        'admin_notification_preferences'
    ]
    LOOP

        EXECUTE format(
            'CREATE INDEX IF NOT EXISTS %I
             ON public.%I (business_id)',
            'idx_' || v_table || '_business_id',
            v_table
        );

    END LOOP;

END $$;

CREATE INDEX IF NOT EXISTS idx_appointments_business_date
ON public.appointments (
    business_id,
    appointment_date
);

CREATE INDEX IF NOT EXISTS idx_appointments_business_staff
ON public.appointments (
    business_id,
    staff_id,
    appointment_date
);

COMMIT;