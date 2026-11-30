-- DB-01: enforce unambiguous provider identity lookup.
--
-- This migration fails closed. It reports only aggregate counts, never
-- account identifiers or personal data. It does not remove, combine, or
-- rewrite any account row.

DO $$
DECLARE
  duplicate_provider_identities bigint;
  duplicate_user_providers bigint;
  empty_identity_rows bigint;
BEGIN
  SELECT count(*) INTO duplicate_provider_identities
  FROM (
    SELECT 1
    FROM "Account"
    GROUP BY "providerId", "accountId"
    HAVING count(*) > 1
  ) AS duplicate_provider_identity_groups;

  SELECT count(*) INTO duplicate_user_providers
  FROM (
    SELECT 1
    FROM "Account"
    GROUP BY "userId", "providerId"
    HAVING count(*) > 1
  ) AS duplicate_user_provider_groups;

  SELECT count(*) INTO empty_identity_rows
  FROM "Account"
  WHERE length("providerId") = 0 OR length("accountId") = 0;

  IF duplicate_provider_identities > 0 THEN
    RAISE EXCEPTION
      'DB-01 preflight failed: % duplicate (providerId, accountId) groups',
      duplicate_provider_identities;
  END IF;

  IF duplicate_user_providers > 0 THEN
    RAISE EXCEPTION
      'DB-01 preflight failed: % duplicate (userId, providerId) groups',
      duplicate_user_providers;
  END IF;

  IF empty_identity_rows > 0 THEN
    RAISE EXCEPTION
      'DB-01 preflight failed: % rows with an empty providerId or accountId',
      empty_identity_rows;
  END IF;
END $$;

ALTER TABLE "Account"
  ADD CONSTRAINT "Account_providerId_accountId_key"
  UNIQUE ("providerId", "accountId");
