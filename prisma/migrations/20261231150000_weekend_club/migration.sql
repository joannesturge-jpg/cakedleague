-- Weekend Club (/weekends). Only adds new tables; nothing existing changes.
-- CreateTable
CREATE TABLE "WeekendGroup" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "inviteCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeekendGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeekendMember" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "pinHash" TEXT NOT NULL,
    "photo" TEXT,
    "photoAt" TIMESTAMP(3),
    "isOwner" BOOLEAN NOT NULL DEFAULT false,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "failedPins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "busySavedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeekendMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeekendBusyDay" (
    "memberId" TEXT NOT NULL,
    "date" TEXT NOT NULL,

    CONSTRAINT "WeekendBusyDay_pkey" PRIMARY KEY ("memberId","date")
);

-- CreateTable
CREATE TABLE "WeekendEvent" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "endDate" TEXT,
    "startTime" TEXT,
    "endTime" TEXT,
    "location" TEXT NOT NULL DEFAULT '',
    "link" TEXT NOT NULL DEFAULT '',
    "details" TEXT NOT NULL DEFAULT '',
    "color" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeekendEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeekendEventItem" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "assigneeIds" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "WeekendEventItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeekendComment" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeekendComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeekendPoll" (
    "id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "maxPicks" INTEGER NOT NULL DEFAULT 1,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "allowAdd" BOOLEAN NOT NULL DEFAULT false,
    "closesAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeekendPoll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeekendPollOption" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "WeekendPollOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeekendPollVote" (
    "optionId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,

    CONSTRAINT "WeekendPollVote_pkey" PRIMARY KEY ("optionId","memberId")
);

-- CreateIndex
CREATE UNIQUE INDEX "WeekendMember_nameKey_key" ON "WeekendMember"("nameKey");

-- CreateIndex
CREATE INDEX "WeekendEvent_date_idx" ON "WeekendEvent"("date");

-- CreateIndex
CREATE INDEX "WeekendEventItem_eventId_idx" ON "WeekendEventItem"("eventId");

-- CreateIndex
CREATE INDEX "WeekendComment_eventId_idx" ON "WeekendComment"("eventId");

-- CreateIndex
CREATE INDEX "WeekendPollOption_pollId_idx" ON "WeekendPollOption"("pollId");

-- CreateIndex
CREATE INDEX "WeekendPollVote_pollId_idx" ON "WeekendPollVote"("pollId");

-- AddForeignKey
ALTER TABLE "WeekendBusyDay" ADD CONSTRAINT "WeekendBusyDay_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "WeekendMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendEvent" ADD CONSTRAINT "WeekendEvent_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "WeekendMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendEvent" ADD CONSTRAINT "WeekendEvent_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "WeekendMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendEventItem" ADD CONSTRAINT "WeekendEventItem_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "WeekendEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendComment" ADD CONSTRAINT "WeekendComment_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "WeekendEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendComment" ADD CONSTRAINT "WeekendComment_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "WeekendMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendPoll" ADD CONSTRAINT "WeekendPoll_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "WeekendMember"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendPollOption" ADD CONSTRAINT "WeekendPollOption_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "WeekendPoll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendPollVote" ADD CONSTRAINT "WeekendPollVote_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "WeekendPollOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendPollVote" ADD CONSTRAINT "WeekendPollVote_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "WeekendMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeekendPollVote" ADD CONSTRAINT "WeekendPollVote_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "WeekendPoll"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Closes Supabase's public REST access, same as every other table
-- (see 20261021090000_enable_row_level_security).
ALTER TABLE "WeekendGroup" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekendMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekendBusyDay" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekendEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekendEventItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekendComment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekendPoll" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekendPollOption" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekendPollVote" ENABLE ROW LEVEL SECURITY;
