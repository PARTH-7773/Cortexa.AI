import Integration from "../models/integration.model.js";
import { decrypt, encrypt } from "../utils/encrypt-decrypt.js";

const GRAPH_VERSION = "v23.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

async function getInstagramConnection(userId) {
  if (!userId) {
    throw new Error("userId is required to publish to Instagram");
  }

  const connection = await Integration.findOne({
    userId,
    provider: "instagram",
    status: "connected",
    $or: [
      { services: "instagram" },
      { services: "instagram_publish" },
      { services: { $exists: false } },
      { services: { $size: 0 } },
    ],
  }).select(
    "+tokens.accessToken +tokens.refreshToken +tokens.expiresAt +metadata.igUserId +metadata.instagramAccountId +metadata.username",
  );

  if (!connection) {
    throw new Error("No connected Instagram integration found for this user");
  }

  const accessToken = connection.tokens?.accessToken
    ? decrypt(connection.tokens.accessToken)
    : "";

  if (!accessToken) {
    throw new Error("Stored Instagram access token is missing or unreadable");
  }

  const igUserId =
    connection.metadata?.igUserId ||
    connection.metadata?.instagramAccountId ||
    connection.providerAccountId;

  if (!igUserId) {
    throw new Error("Instagram Business/Creator account ID is missing");
  }

  return {
    connection,
    accessToken,
    igUserId,
    username: connection.metadata?.username || "",
  };
}

async function waitForContainerReady(
  igUserId,
  creationId,
  accessToken,
  maxAttempts = 6,
) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const statusUrl = new URL(`${GRAPH_BASE}/${creationId}`);
    statusUrl.searchParams.set("fields", "status_code");
    statusUrl.searchParams.set("access_token", accessToken);

    const res = await fetch(statusUrl);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.error?.message || "Failed to check media status");
    }

    if (data.status_code === "FINISHED") return;
    if (data.status_code === "ERROR") {
      throw new Error("Instagram failed while processing the media container");
    }

    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

export async function publishInstagramPost(
  userId,
  { imageUrl, caption = "", altText = "" },
) {
  const { accessToken, igUserId, username } =
    await getInstagramConnection(userId);

  // Step 1: Create media container
  const createParams = new URLSearchParams({
    image_url: imageUrl,
    access_token: accessToken,
  });
  if (caption) createParams.set("caption", caption);
  if (altText) createParams.set("alt_text", altText);

  const createRes = await fetch(`${GRAPH_BASE}/${igUserId}/media`, {
    method: "POST",
    body: createParams,
  });
  const createData = await createRes.json();

  if (!createRes.ok || !createData?.id) {
    throw new Error(
      createData?.error?.message ||
        "Failed to create Instagram media container",
    );
  }

  await waitForContainerReady(igUserId, createData.id, accessToken);

  // Step 2: Publish container
  const publishParams = new URLSearchParams({
    creation_id: createData.id,
    access_token: accessToken,
  });

  const publishRes = await fetch(`${GRAPH_BASE}/${igUserId}/media_publish`, {
    method: "POST",
    body: publishParams,
  });
  const publishData = await publishRes.json();

  if (!publishRes.ok || !publishData?.id) {
    throw new Error(
      publishData?.error?.message || "Failed to publish Instagram post",
    );
  }

  // Optional permalink lookup
  let permalink = null;
  try {
    const mediaUrl = new URL(`${GRAPH_BASE}/${publishData.id}`);
    mediaUrl.searchParams.set("fields", "permalink");
    mediaUrl.searchParams.set("access_token", accessToken);
    const mediaRes = await fetch(mediaUrl);
    const mediaData = await mediaRes.json();
    permalink = mediaData?.permalink || null;
  } catch {
    // Non-fatal
  }

  return {
    mediaId: publishData.id,
    creationId: createData.id,
    username,
    permalink,
  };
}

export function encryptInstagramToken(token) {
  return encrypt(token);
}
