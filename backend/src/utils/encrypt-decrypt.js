import crypto from "crypto"
import config from "../config/ENV.config.js"

const getKey = () => {
    if (!config.ENCRYPTION_KEY || !/^[0-9A-Fa-f]{64}$/.test(config.ENCRYPTION_KEY)) {
        throw new Error("Invalid encryption key");
    }
    return config.ENCRYPTION_KEY
}

export const encrypt = (text) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv)

    const encrypted = Buffer.concat([
        cipher.update(text, "utf8"),
        cipher.final()
    ])
    return [
        iv.toString("hex"),
        cipher.getAuthTag().toString(),
        encrypted.toString("hex")
    ].join(":")
}

export const decrypt = (value) => {
    const { iv, tag, data } = value.split(":");
    if(!iv || !tag || !data){
        throw new Error("Invalid encrypted value");
    }
    const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(iv,"hex"));
    decipher.setAuthTag(Buffer.from(tag, "hex"));

    return Buffer.concat([
        decipher.update(Buffer.from(data,"hex")),
        decipher.final()
    ]).toString("utf8")
}