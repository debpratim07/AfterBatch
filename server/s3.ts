// Offline migration adapter. A deployment must supply an authenticated, bucket-scoped client.
import { requireThat } from "./domain.js";
import { hash, type FileStore } from "./store.js";
export interface Objects {
  putObject(input: {
    Bucket: string;
    Key: string;
    Body: Buffer;
    IfNoneMatch: "*";
  }): Promise<unknown>;
  getObject(input: {
    Bucket: string;
    Key: string;
  }): Promise<{ Body?: { transformToByteArray(): Promise<Uint8Array> } }>;
}
export function privateObjects(
  client: Objects,
  bucket: string,
  demo: string,
): FileStore {
  function key(id: string) {
    requireThat([demo, id].every((s) => /^[0-9a-f-]{36}$/.test(s)));
    return "demos/" + demo + "/" + id;
  }
  return {
    async put(f, bytes) {
      requireThat(hash(bytes) === f.hash, 409);
      await client.putObject({
        Bucket: bucket,
        Key: key(f.id),
        Body: bytes,
        IfNoneMatch: "*",
      });
    },
    async get(f) {
      const object = await client.getObject({ Bucket: bucket, Key: key(f.id) });
      const bytes = await object.Body?.transformToByteArray();
      requireThat(
        bytes && hash(bytes) === f.hash,
        409,
        "integrity",
        "File integrity check failed.",
      );
      return Buffer.from(bytes);
    },
  };
}
