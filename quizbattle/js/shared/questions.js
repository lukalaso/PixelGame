(function (QB) {
  'use strict';

  // PLACEHOLDER content. Replace with questions from your lessons.
  // answer = index into options. The server shuffles options per match.
  QB.QuestionBank = [
    // --- web ---
    { id: 'w1', topic: 'web', text: 'Which HTML tag defines the largest heading?', options: ['<h6>', '<head>', '<h1>', '<header>'], answer: 2 },
    { id: 'w2', topic: 'web', text: 'Which CSS property changes the text colour?', options: ['color', 'font-color', 'text-style', 'fg'], answer: 0 },
    { id: 'w3', topic: 'web', text: 'What does DOM stand for?', options: ['Data Object Mode', 'Document Object Model', 'Digital Output Map', 'Document Order Method'], answer: 1 },
    { id: 'w4', topic: 'web', text: 'Which keyword declares a block-scoped variable in JavaScript?', options: ['var', 'dim', 'define', 'let'], answer: 3 },
    { id: 'w5', topic: 'web', text: 'Which array method adds an element to the end?', options: ['pop', 'shift', 'push', 'unshift'], answer: 2 },
    { id: 'w6', topic: 'web', text: 'What does === check in JavaScript?', options: ['Value only', 'Value and type', 'Type only', 'Reference only'], answer: 1 },
    { id: 'w7', topic: 'web', text: 'Which HTTP status code means "Not Found"?', options: ['200', '301', '500', '404'], answer: 3 },
    { id: 'w8', topic: 'web', text: 'Which tag loads an external JavaScript file?', options: ['<script>', '<link>', '<style>', '<js>'], answer: 0 },
    // --- networks ---
    { id: 'n1', topic: 'networks', text: 'What does IP stand for?', options: ['Internet Protocol', 'Internal Port', 'Information Packet', 'Integrated Process'], answer: 0 },
    { id: 'n2', topic: 'networks', text: 'Which OSI layer is responsible for routing?', options: ['Data Link', 'Transport', 'Network', 'Session'], answer: 2 },
    { id: 'n3', topic: 'networks', text: 'What is the default port for HTTPS?', options: ['80', '21', '22', '443'], answer: 3 },
    { id: 'n4', topic: 'networks', text: 'Which protocol translates domain names into IP addresses?', options: ['DHCP', 'DNS', 'FTP', 'SMTP'], answer: 1 },
    { id: 'n5', topic: 'networks', text: 'Which device forwards packets between different networks?', options: ['Hub', 'Repeater', 'Switch', 'Router'], answer: 3 },
    { id: 'n6', topic: 'networks', text: 'Which transport protocol is connectionless?', options: ['TCP', 'UDP', 'Both', 'Neither'], answer: 1 },
    { id: 'n7', topic: 'networks', text: 'What kind of address is 192.168.1.1?', options: ['Public IPv6', 'MAC address', 'Private IPv4', 'URL'], answer: 2 },
    { id: 'n8', topic: 'networks', text: 'How many bits are in an IPv4 address?', options: ['16', '32', '64', '128'], answer: 1 },
  ];

  // Topic id -> label. Add a topic here and tag questions with its id.
  QB.Topics = { web: 'Web Basics', networks: 'Networking' };

  QB.poolFor = (topics) => QB.QuestionBank.filter((q) => topics.includes(q.topic));

  QB.describeSettings = (s) => {
    const everything = Object.keys(QB.Topics).every((t) => s.topics.includes(t));
    const label = everything ? 'All topics' : s.topics.map((t) => QB.Topics[t]).join(' + ');
    return `${label} · ${s.rounds} questions`;
  };
})(window.QB = window.QB || {});
