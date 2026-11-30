-- CreateTable
CREATE TABLE "AICachedAnswer" (
    "id" TEXT NOT NULL,
    "questionKey" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "hitCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AICachedAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIRateLimit" (
    "id" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AIRateLimit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AICachedAnswer_questionKey_key" ON "AICachedAnswer"("questionKey");

-- CreateIndex
CREATE INDEX "AICachedAnswer_createdAt_idx" ON "AICachedAnswer"("createdAt");

-- CreateIndex
CREATE INDEX "AIRateLimit_expiresAt_idx" ON "AIRateLimit"("expiresAt");
