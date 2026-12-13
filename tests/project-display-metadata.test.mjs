import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const contentRoot = new URL('../src/content/journal/', import.meta.url);

test('every canonical project has explicit card identity and summary', async () => {
  const files = (await readdir(contentRoot)).filter((name) => name.endsWith('.mdx'));
  const projects = [];

  for (const name of files) {
    const source = await readFile(new URL(name, contentRoot), 'utf8');
    const frontmatter = source.match(/^---\n([\s\S]*?)\n---/u)?.[1] ?? '';

    if (!/^kind: project$/mu.test(frontmatter)) {
      continue;
    }

    assert.match(frontmatter, /^ {2}name: .+$/mu, `${name} must define a project name`);
    assert.match(frontmatter, /^ {2}summary: >-?$/mu, `${name} must define a project card summary`);
    projects.push(name);
  }

  assert.equal(projects.length, 29);
});

test('project cards use project metadata rather than editorial article titles', async () => {
  const card = await readFile(
    new URL('../src/components/cards/ProjectCard.svelte', import.meta.url),
    'utf8',
  );
  const archive = await readFile(
    new URL('../src/pages/projects/index.astro', import.meta.url),
    'utf8',
  );

  assert.match(card, /project\.name/u);
  assert.doesNotMatch(card, /project\.title/u);
  assert.match(archive, /name: entry\.data\.projectDetails!\.name/u);
  assert.match(archive, /summary: entry\.data\.projectDetails!\.summary/u);
  assert.match(card, /'In Development'/u);
  assert.match(card, /'Engineering'/u);
  assert.match(card, /'Released'/u);
});

test('project statuses describe release state without marking completed work experimental', async () => {
  const files = (await readdir(contentRoot)).filter((name) => name.endsWith('.mdx'));
  const statuses = new Map();

  for (const name of files) {
    const source = await readFile(new URL(name, contentRoot), 'utf8');
    const frontmatter = source.match(/^---\n([\s\S]*?)\n---/u)?.[1] ?? '';

    if (!/^kind: project$/mu.test(frontmatter)) {
      continue;
    }

    const project = frontmatter.match(/^project: ([a-z0-9-]+)$/mu)?.[1];
    const status = frontmatter.match(/^ {2}status: ([a-z-]+)$/mu)?.[1];

    statuses.set(project, status);
    assert.ok(
      ['released', 'engineering', 'in-development'].includes(status),
      `${project} has an unsupported status`,
    );
  }

  assert.equal(statuses.size, 29);
  assert.equal([...statuses.values()].filter((status) => status === 'released').length, 17);
  assert.equal([...statuses.values()].filter((status) => status === 'engineering').length, 11);
  assert.equal([...statuses.values()].filter((status) => status === 'in-development').length, 1);
  assert.equal(statuses.get('rustmind'), 'in-development');
  assert.ok(
    [...statuses.entries()]
      .filter(([project]) => project !== 'rustmind')
      .every(([, status]) => status !== 'in-development'),
  );
  assert.ok([...statuses.values()].every((status) => status !== 'experimental'));
});

test('provided live demos are attached to their canonical project metadata', async () => {
  const expected = new Map([
    ['agent-trace', 'https://agent-trace-two.vercel.app/'],
    ['federated-module-runtime', 'https://weluvabid.github.io/federated-module-runtime/'],
    ['sockker', 'https://weluvabid.github.io/sockker/'],
    ['needle', 'https://weluvabid.github.io/needle/'],
  ]);

  for (const [project, demo] of expected) {
    const names = (await readdir(contentRoot)).filter((name) => name.endsWith('.mdx'));
    let source;

    for (const name of names) {
      const candidate = await readFile(new URL(name, contentRoot), 'utf8');
      const frontmatter = candidate.match(/^---\n([\s\S]*?)\n---/u)?.[1] ?? '';

      if (new RegExp(`^project: ${project}$`, 'mu').test(frontmatter)) {
        source = frontmatter;

        break;
      }
    }

    assert.ok(source, `missing canonical project ${project}`);
    assert.match(
      source,
      new RegExp(`^  demo: ${demo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'mu'),
    );
  }
});
