import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { assertPortAvailable } from "./dev-ports.mjs";

test("occupied port is rejected without closing its owner", async () => {
  const owner = createServer();
  await new Promise(resolve => owner.listen(0, "127.0.0.1", resolve));
  const port = owner.address().port;
  try {
    await assert.rejects(assertPortAvailable(port), /unavailable.*EADDRINUSE/);
    assert.equal(owner.listening, true);
  } finally {
    await new Promise(resolve => owner.close(resolve));
  }
  await assertPortAvailable(port);
});
