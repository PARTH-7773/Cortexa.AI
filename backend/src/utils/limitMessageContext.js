export const limitMessageContext = (message, maxChar = 4000) => {
    if (typeof message.content !== "string") {
        return message;
    }
    if (message.content.length <= maxChar) {
        return message;
    }
    return {
        ...message,
        content: message.content.slice(0, maxChar) + `\n[content truncated]`,
    };
};


