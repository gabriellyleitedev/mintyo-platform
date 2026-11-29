-- O Mintyo é para ME e EPP: sai o acompanhamento do limite do MEI
ALTER TABLE "user_settings" DROP COLUMN "isMei",
DROP COLUMN "annualLimitCents";
