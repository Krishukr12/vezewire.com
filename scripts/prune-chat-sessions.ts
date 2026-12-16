import { pruneExpiredChats } from "@/lib/chat-store";

pruneExpiredChats()
  .then((result) => {
    console.log(JSON.stringify(result));
    if (!result.configured) {
      console.log("CHAT_RETENTION_DAYS is not set, so no chats were deleted.");
    }
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Cleanup failed.");
    process.exitCode = 1;
  });
