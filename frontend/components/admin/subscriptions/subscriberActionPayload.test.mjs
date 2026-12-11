import test from "node:test";
import assert from "node:assert/strict";
import { getSubscriberActionPayload } from "./subscriberActionPayload.mjs";

test("Creator action payload resolves the new subscriber.id response shape", () => {
  const result = getSubscriberActionPayload({ subscriber: { id: "creator-id-1", name: "Creator" } }, "creator");
  assert.equal(result.targetId, "creator-id-1");
  assert.deepEqual(result.rolePayload, { creatorId: "creator-id-1", subscriberRole: "creator" });
});

test("Creator action payload supports legacy nested and direct IDs", () => {
  assert.equal(getSubscriberActionPayload({ subscriber: { _id: "creator-id-2" } }, "creator").targetId, "creator-id-2");
  assert.equal(getSubscriberActionPayload({ subscriber: "creator-id-3" }, "creator").targetId, "creator-id-3");
  assert.equal(getSubscriberActionPayload({ subscriber: { id: { _id: "creator-id-4" } } }, "creator").targetId, "creator-id-4");
});

test("Brand action payload preserves existing primitive and nested ID behavior", () => {
  assert.deepEqual(
    getSubscriberActionPayload({ brand: { _id: "brand-id-1", name: "Brand" } }, "brand"),
    { targetId: "brand-id-1", rolePayload: { brandId: "brand-id-1" } }
  );
  assert.equal(getSubscriberActionPayload({ brand: "brand-id-2" }, "brand").targetId, "brand-id-2");
});

test("Role payload never contains a complete subscriber object", () => {
  const result = getSubscriberActionPayload({ subscriber: { id: "creator-id-5", name: "Creator" } }, "creator");
  assert.equal(typeof result.targetId, "string");
  assert.equal(result.rolePayload.creatorId, "creator-id-5");
  assert.equal(typeof result.rolePayload.creatorId, "string");
});
