import { createApp } from "./app.js";

const port = Number(process.env.PORT || 3002);
createApp({ trustProxy: Number(process.env.TRUST_PROXY || 0) }).listen(port, () => console.log(`Depo analizi: http://localhost:${port}`));
