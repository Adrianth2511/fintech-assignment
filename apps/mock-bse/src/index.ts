import app from "./app";

const PORT = parseInt(process.env.BSE_PORT || "4001", 10);

app.listen(PORT, () => {
  console.log(`[BSE] Mock BSE API listening on port ${PORT}`);
  console.log(`[BSE] Delay: ${process.env.BSE_DELAY_MS || "0"}ms`);
  console.log(`[BSE] Failure rate: ${process.env.BSE_FAILURE_RATE || "0.20"}`);
});
