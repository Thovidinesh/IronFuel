-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "goal" TEXT NOT NULL DEFAULT 'Lean Strength',
    "workoutPlace" TEXT NOT NULL DEFAULT 'Going to Gym',
    "calorieGoal" INTEGER NOT NULL DEFAULT 2400,
    "proteinGoal" INTEGER NOT NULL DEFAULT 180,
    "carbsGoal" INTEGER NOT NULL DEFAULT 250,
    "fatGoal" INTEGER NOT NULL DEFAULT 75,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inbody_reports" (
    "id" SERIAL NOT NULL,
    "testDate" TEXT,
    "deviceModel" TEXT,
    "heightCm" DOUBLE PRECISION,
    "weightKg" DOUBLE PRECISION,
    "age" INTEGER,
    "gender" TEXT,
    "totalBodyWater" DOUBLE PRECISION,
    "proteinMass" DOUBLE PRECISION,
    "minerals" DOUBLE PRECISION,
    "bodyFatMass" DOUBLE PRECISION,
    "smm" DOUBLE PRECISION,
    "bmi" DOUBLE PRECISION,
    "pbf" DOUBLE PRECISION,
    "inBodyScore" INTEGER,
    "targetWeight" DOUBLE PRECISION,
    "weightControl" DOUBLE PRECISION,
    "fatControl" DOUBLE PRECISION,
    "muscleControl" DOUBLE PRECISION,
    "waistHipRatio" DOUBLE PRECISION,
    "visceralFatLevel" INTEGER,
    "fatFreeMass" DOUBLE PRECISION,
    "bmr" INTEGER,
    "obesityDegree" DOUBLE PRECISION,
    "smi" DOUBLE PRECISION,
    "recommendedCalories" INTEGER,
    "leanLeftArm" DOUBLE PRECISION,
    "leanRightArm" DOUBLE PRECISION,
    "leanTrunk" DOUBLE PRECISION,
    "leanLeftLeg" DOUBLE PRECISION,
    "leanRightLeg" DOUBLE PRECISION,
    "fatLeftArm" DOUBLE PRECISION,
    "fatRightArm" DOUBLE PRECISION,
    "fatTrunk" DOUBLE PRECISION,
    "fatLeftLeg" DOUBLE PRECISION,
    "fatRightLeg" DOUBLE PRECISION,
    "rawExtractedJson" JSONB,
    "source" TEXT NOT NULL DEFAULT 'inbody_ocr',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" INTEGER NOT NULL,

    CONSTRAINT "inbody_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "inbody_reports_userId_idx" ON "inbody_reports"("userId");

-- AddForeignKey
ALTER TABLE "inbody_reports" ADD CONSTRAINT "inbody_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
