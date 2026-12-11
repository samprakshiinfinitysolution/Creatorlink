const toMongoIdString = (value) => {
  if (typeof value === "string") return value || null;
  if (!value || typeof value !== "object") return null;

  if (typeof value.toHexString === "function") return value.toHexString();
  if (value.id !== undefined && value.id !== value) return toMongoIdString(value.id);
  if (value._id !== undefined && value._id !== value) return toMongoIdString(value._id);
  return null;
};

export const getSubscriberActionPayload = (actionSub, roleScope) => {
  const targetId = roleScope === "creator"
    ? toMongoIdString(actionSub?.subscriber?.id) ||
      toMongoIdString(actionSub?.subscriber?._id) ||
      toMongoIdString(actionSub?.subscriber) ||
      toMongoIdString(actionSub?.brand?._id) ||
      toMongoIdString(actionSub?.brand)
    : toMongoIdString(actionSub?.brand?._id) || toMongoIdString(actionSub?.brand);

  return {
    targetId,
    rolePayload: roleScope === "creator"
      ? { creatorId: targetId, subscriberRole: "creator" }
      : { brandId: targetId }
  };
};
