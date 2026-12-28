import assert from 'node:assert/strict';
import { normalizeAgentSources } from '../src/services/agentSources.ts';

const normalizedPreferred = normalizeAgentSources({
  sources: [{ id: 'normalized-1', title: 'Normalized title', section: 'Normalized section' }],
  source_details: [{ document_title: 'Raw title', section_heading: 'Raw section' }]
});
assert.deepEqual(normalizedPreferred, { hasSourceDetails: true, sources: [{
  id: 'normalized-1',
  title: 'Normalized title',
  section: 'Normalized section'
}] });

const detailsFallback = normalizeAgentSources({
  sources: [null, '', '  ', {}],
  source_details: [{
    document_id: 'doc-2',
    document_title: '  Policy document  ',
    section_heading: '  Exceptions  ',
    content: 'Relevant policy excerpt'
  }]
});
assert.deepEqual(detailsFallback, { hasSourceDetails: true, sources: [{
  id: 'doc-2',
  title: 'Policy document',
  section: 'Exceptions',
  excerpt: 'Relevant policy excerpt'
}] });

const supportedAliases = normalizeAgentSources({
  sources: [
    { name: 'Named source', section: 'Named section', excerpt: 'Excerpt text' },
    { title: 'Titled source', content: 'Content text' },
    { id: 'metadata-only-id' }
  ]
});
assert.deepEqual(supportedAliases.sources, [
  {
    id: 'source-1',
    title: 'Named source',
    section: 'Named section',
    excerpt: 'Excerpt text'
  },
  {
    id: 'source-2',
    title: 'Titled source',
    section: 'Section not specified',
    excerpt: 'Content text'
  },
  {
    id: 'metadata-only-id',
    title: 'Knowledge base source 3',
    section: 'Section not specified'
  }
]);

const nestedResponse = normalizeAgentSources({
  sources: {
    data: [[{
      document: {
        metadata: {
          document_title: 'Nested operations handbook',
          section_heading: 'Traffic delays'
        },
        content: 'Nested source excerpt'
      }
    }]]
  }
});
assert.deepEqual(nestedResponse, {
  hasSourceDetails: true,
  sources: [{
    id: 'source-1',
    title: 'Nested operations handbook',
    section: 'Traffic delays',
    excerpt: 'Nested source excerpt'
  }]
});

const unavailableSources = normalizeAgentSources({
  sources: [null, '', '   ', {}, { title: null, section: ' ', content: null }],
  source_details: [null, '', '   ', {}]
});
assert.deepEqual(unavailableSources, { hasSourceDetails: true, sources: [] });

const livePolicyResponse = normalizeAgentSources({
  sources: [
    'Customer Support Policy',
    'Delivery Delay Standard Operating Procedure'
  ],
  source_details: [
    {
      chunk_id: '3ce7b44fbacd8875',
      document_id: 'LOG-DELAY-002',
      document_title: 'Delivery Delay Standard Operating Procedure',
      category: 'Standard Operating Procedures',
      section_heading: '3. Corrective Actions',
      content: 'Contact the responsible operations team.',
      normalized_score: 1
    },
    {
      chunk_id: 'fd089c08d61db8e6',
      document_id: 'LOG-CUSTOMER-004',
      document_title: 'Customer Support Policy',
      category: 'Customer Support',
      section_heading: 'Customer Support Policy',
      content: 'Forward operational issues to the Operations team.',
      normalized_score: 0.98
    }
  ]
});
assert.deepEqual(livePolicyResponse, {
  hasSourceDetails: true,
  sources: [
    {
      id: '3ce7b44fbacd8875',
      title: 'Delivery Delay Standard Operating Procedure',
      section: '3. Corrective Actions',
      excerpt: 'Contact the responsible operations team.'
    },
    {
      id: 'fd089c08d61db8e6',
      title: 'Customer Support Policy',
      section: 'Customer Support Policy',
      excerpt: 'Forward operational issues to the Operations team.'
    }
  ]
});

const liveShipmentResponse = normalizeAgentSources({
  sources: ['orders_logistics', 'monitors_logistics'],
  source_details: []
});
assert.deepEqual(liveShipmentResponse, {
  hasSourceDetails: true,
  sources: [
    {
      id: 'source-1',
      title: 'orders_logistics',
      section: 'Section not specified'
    },
    {
      id: 'source-2',
      title: 'monitors_logistics',
      section: 'Section not specified'
    }
  ]
});

const emptyPayload = normalizeAgentSources({
  sources: [],
  source_details: []
});
assert.deepEqual(emptyPayload, {
  hasSourceDetails: false,
  sources: []
});

const wrappedLiveResponse = normalizeAgentSources({
  data: {
    sources: ['Customer Support Policy', 'Shipment Tracking'],
    source_details: [
      {
        chunk_id: 'chunk-1',
        document_id: 'LOG-CUSTOMER-004',
        document_title: 'Customer Support Policy',
        category: 'Customer Support',
        section_heading: 'Customer Support Policy',
        content: 'Forward operational issues to the Operations team.',
        normalized_score: 1
      }
    ]
  }
});
assert.deepEqual(wrappedLiveResponse, {
  hasSourceDetails: true,
  sources: [
    {
      id: 'chunk-1',
      title: 'Customer Support Policy',
      section: 'Customer Support Policy',
      excerpt: 'Forward operational issues to the Operations team.'
    }
  ]
});

console.log('Agent source normalization passed: flat and nested response shapes, precedence, fallbacks, and empty-entry filtering.');
