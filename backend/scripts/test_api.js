const BASE = 'http://localhost:3001';

async function post(path, body) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (e) {
    return text;
  }
}

async function main() {
  try {
    console.log('Calling /api/generate-script');
    const gen = await post('/api/generate-script', {
      prompt: 'Write a short comedic scene about a robot barista.',
      characters: ['BaristaBot', 'Customer'],
    });
    console.log('generate-script response:', gen);

    const runId = gen?.runId;
    if (!runId) {
      console.error('No runId returned, skipping compile step.');
      process.exit(1);
    }

    console.log(`Calling /api/compile-drama for runId=${runId}`);
    const comp = await post('/api/compile-drama', { runId });
    console.log('compile-drama response:', comp);
  } catch (err) {
    console.error('Test script failed:', err);
    process.exit(1);
  }
}

main();
