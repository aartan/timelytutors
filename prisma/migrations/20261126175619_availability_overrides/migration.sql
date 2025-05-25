-- AlterEnum
ALTER TYPE "OverrideType" ADD VALUE 'AVAILABLE';

-- AlterTable
ALTER TABLE "TutorAvailabilityOverride" ADD COLUMN     "endMinute" INTEGER,
ADD COLUMN     "startMinute" INTEGER;
