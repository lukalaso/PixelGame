// answer = index into options. The server shuffles options per match.
export const QuestionBank = [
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
  // --- cs ---
  { id: 'c1', topic: 'cs', text: 'What is the worst-case time complexity of binary search?', options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], answer: 1 },
  { id: 'c2', topic: 'cs', text: 'Which data structure follows Last-In, First-Out (LIFO)?', options: ['Queue', 'Heap', 'Stack', 'Graph'], answer: 2 },
  { id: 'c3', topic: 'cs', text: 'How many bits are in one byte?', options: ['4', '8', '16', '32'], answer: 1 },
  { id: 'c4', topic: 'cs', text: 'What base does hexadecimal use?', options: ['Base 2', 'Base 8', 'Base 10', 'Base 16'], answer: 3 },
  { id: 'c5', topic: 'cs', text: 'Which logic gate outputs true only when both inputs differ?', options: ['AND', 'OR', 'XOR', 'NAND'], answer: 2 },
  { id: 'c6', topic: 'cs', text: 'What does CPU stand for?', options: ['Central Processing Unit', 'Core Program Utility', 'Computer Power Unit', 'Control Path User'], answer: 0 },
  { id: 'c7', topic: 'cs', text: 'Which sorting algorithm repeatedly swaps adjacent elements?', options: ['Merge sort', 'Bubble sort', 'Quick sort', 'Heap sort'], answer: 1 },
  { id: 'c8', topic: 'cs', text: 'What value is 1010 in binary?', options: ['8', '10', '12', '14'], answer: 1 },
  // --- science ---
  { id: 's1', topic: 'science', text: 'Which planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter', 'Saturn'], answer: 1 },
  { id: 's2', topic: 'science', text: 'What is the chemical symbol for gold?', options: ['Gd', 'Ag', 'Au', 'Go'], answer: 2 },
  { id: 's3', topic: 'science', text: 'Roughly how long does light take to reach Earth from the Sun?', options: ['8 seconds', '8 minutes', '8 hours', '8 days'], answer: 1 },
  { id: 's4', topic: 'science', text: 'Which gas makes up most of Earth’s atmosphere?', options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Argon'], answer: 2 },
  { id: 's5', topic: 'science', text: 'What unit measures electrical resistance?', options: ['Volt', 'Ampere', 'Watt', 'Ohm'], answer: 3 },
  { id: 's6', topic: 'science', text: 'How many bones are in the adult human body?', options: ['186', '206', '226', '256'], answer: 1 },
  { id: 's7', topic: 'science', text: 'At sea level, at what temperature does water boil in Celsius?', options: ['90°C', '100°C', '112°C', '212°C'], answer: 1 },
  { id: 's8', topic: 'science', text: 'Which particle carries a negative electric charge?', options: ['Proton', 'Neutron', 'Electron', 'Photon'], answer: 2 },
];

// Topic id -> label. Add a topic here and tag questions with its id.
export const Topics = {
  web: 'Web Basics',
  networks: 'Networking',
  cs: 'Computer Science',
  science: 'Science & Tech',
};

export const poolFor = (topics) => QuestionBank.filter((q) => topics.includes(q.topic));

export const describeSettings = (s) => {
  const everything = Object.keys(Topics).every((t) => s.topics.includes(t));
  const label = everything ? 'All topics' : s.topics.map((t) => Topics[t]).join(' + ');
  return `${label} · ${s.rounds} questions`;
};
