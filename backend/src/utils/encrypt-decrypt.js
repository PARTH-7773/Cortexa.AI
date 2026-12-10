import crypto from "crypto";
import config from "../config/ENV.config.js";

const getKey = () => {
  const key = config.ENCRYPTION_KEY;
  if (!key || !/^[0-9A-Fa-f]{64}$/.test(key)) {
    throw new Error(
      "ENCRYPTION_KEY must be a 64-character hex string (32 bytes)",
    );
  }
  return Buffer.from(key, "hex");
};

export const encrypt = (text) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);

  const encrypted = Buffer.concat([
    cipher.update(text, "utf8"),
    cipher.final(),
  ]);

  return [
    iv.toString("hex"),
    cipher.getAuthTag().toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
};

export const decrypt = (value) => {
  if (!value || typeof value !== "string") {
    throw new Error("Invalid encrypted value");
  }
  const [iv, tag, data] = value.split(":");
  if (!iv || !tag || !data) {
    throw new Error("Invalid encrypted value");
  }

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getKey(),
    Buffer.from(iv, "hex"),
  );
  decipher.setAuthTag(Buffer.from(tag, "hex"));

  return Buffer.concat([
    decipher.update(Buffer.from(data, "hex")),
    decipher.final(),
  ]).toString("utf8");
};
// ```[cite: 12]

// If you want to generate a valid 64-character hex `ENCRYPTION_KEY` for `.env`, you can run:
// `node -e "console.log(crypto.randomBytes(32).toString('hex'))"`

// Once you save this, restart your backend and test connecting Google again.




















// import crypto from "crypto"
// import config from "../config/ENV.config.js"

// const getKey = () => {
//     const key = config.ENCRYPTION_KEY
//     if (!key || !/^[0-9A-Fa-f]{64}$/.test(key)) {
//         throw new Error("ENCRYPTION_KEY must be a 64-character hex string (32 bytes)");
//     }
//     return key
// }

// export const encrypt = (text) => {
//     const iv = crypto.randomBytes(12);
//     const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv)

//     const encrypted = Buffer.concat([
//         cipher.update(text, "utf8"),
//         cipher.final()
//     ])
//     return [
//         iv.toString("hex"),
//         cipher.getAuthTag().toString(),
//         encrypted.toString("hex")
//     ].join(":")
// }

// export const decrypt = (value) => {
//     const [ iv, tag, data ] = value.split(":");
//     if(!iv || !tag || !data){
//         throw new Error("Invalid encrypted value");
//     }
//     const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(iv,"hex"));
//     decipher.setAuthTag(Buffer.from(tag, "hex"));

//     return Buffer.concat([
//         decipher.update(Buffer.from(data,"hex")),
//         decipher.final()
//     ]).toString("utf8")
// }