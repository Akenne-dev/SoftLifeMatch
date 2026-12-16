// A small load test: many visitors asking for the same pages at once.
//   node scripts/load-test.mjs http://localhost:3000 --users 50 --seconds 20
// Only point it at your own server, and not at the free live host during real use.
const [base = "http://localhost:3000"] = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--"));
const option = (name, fallback) => Number(process.argv[process.argv.indexOf(`--${name}`) + 1]) || fallback;
const users = process.argv.includes("--users") ? option("users", 25) : 25;
const seconds = process.argv.includes("--seconds") ? option("seconds", 15) : 15;

const PATHS = ["/", "/signup", "/login", "/terms", "/api/ping"];
const times = [];
let failed = 0;
const end = Date.now() + seconds * 1000;

async function visitor(n) {
  for (let i = n; Date.now() < end; i++) {
    const started = performance.now();
    try {
      const res = await fetch(base + PATHS[i % PATHS.length]);
      await res.arrayBuffer();
      if (!res.ok) failed++;
    } catch {
      failed++;
    }
    times.push(performance.now() - started);
  }
}

await Promise.all(Array.from({ length: users }, (_, n) => visitor(n)));
times.sort((a, b) => a - b);
const at = (p) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * p))] ?? 0);
console.log(`${users} visitors for ${seconds}s on ${base}`);
console.log(`requests: ${times.length} (${Math.round(times.length / seconds)} a second), failed: ${failed}`);
console.log(`time to answer: half under ${at(0.5)} ms, 95% under ${at(0.95)} ms, 99% under ${at(0.99)} ms`);
