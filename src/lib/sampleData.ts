import type { Question, SourceDocument } from '../types';

export const SAMPLE_PASTE_TEXT = `1. Which of the following is a primary key in a relational database?
A) A column that allows duplicate values
B) A column that uniquely identifies each row
C) A column containing only NULL values
D) A column used only for sorting
Answer: B
Explanation: A primary key enforces both uniqueness and NOT NULL constraints so every row in a table can be uniquely identified.

2. What is the worst-case time complexity of binary search on a sorted array of n elements?
A) O(n)
B) O(n log n)
C) O(log n)
D) O(1)
Answer: C
Explanation: Each comparison halves the remaining search interval, giving logarithmic O(log n) steps in the worst case.

3. Which normal form eliminates transitive functional dependencies on non-prime attributes?
A) First Normal Form (1NF)
B) Second Normal Form (2NF)
C) Third Normal Form (3NF)
D) Unnormalized Form
Answer: C
Explanation: A relation is in 3NF when it is in 2NF and no non-prime attribute depends transitively on a candidate key.

4. Which HTTP status code indicates that a request succeeded and a new resource was created?
A) 200 OK
B) 201 Created
C) 204 No Content
D) 304 Not Modified
Answer: B
Explanation: 201 Created confirms the request succeeded and resulted in one or more new resources being created.

5. Which data structure operates strictly on a First-In, First-Out (FIFO) principle?
A) Stack
B) Queue
C) Binary Heap
D) Adjacency Matrix
Answer: B
Explanation: Elements added to the rear of a queue are removed from the front in the exact order they arrived.

6. In TCP/IP networking, which protocol translates human-readable domain names into IP addresses?
A) DHCP
B) ARP
C) DNS
D) ICMP
Answer: C
Explanation: The Domain Name System (DNS) resolves domain names like example.com to numerical IP addresses.`;

export function buildSamplePack(): { document: SourceDocument; questions: Question[] } {
  const now = new Date().toISOString();
  const docId = 'doc_sample_cs_fundamentals';

  const document: SourceDocument = {
    id: docId,
    fileName: 'CS Fundamentals Practice Set.txt',
    fileType: 'text/plain',
    fileSize: SAMPLE_PASTE_TEXT.length,
    processingStatus: 'ready',
    extractedQuestionCount: 6,
    extractionMethod: 'sample',
    createdAt: now,
  };

  const questions: Question[] = [
    {
      id: 'sample_q1',
      questionNumber: 1,
      questionText: 'Which of the following is a primary key in a relational database?',
      options: [
        { id: 'sample_q1_a', text: 'A column that allows duplicate values' },
        { id: 'sample_q1_b', text: 'A column that uniquely identifies each row' },
        { id: 'sample_q1_c', text: 'A column containing only NULL values' },
        { id: 'sample_q1_d', text: 'A column used only for sorting' },
      ],
      correctOptionIds: ['sample_q1_b'],
      explanation:
        'A primary key enforces both uniqueness and NOT NULL constraints so every row in a table can be uniquely identified.',
      questionType: 'single',
      sourceDocumentId: docId,
      sourcePage: 1,
      confidence: 0.99,
      verificationStatus: 'verified',
    },
    {
      id: 'sample_q2',
      questionNumber: 2,
      questionText:
        'What is the worst-case time complexity of binary search on a sorted array of n elements?',
      options: [
        { id: 'sample_q2_a', text: 'O(n)' },
        { id: 'sample_q2_b', text: 'O(n log n)' },
        { id: 'sample_q2_c', text: 'O(log n)' },
        { id: 'sample_q2_d', text: 'O(1)' },
      ],
      correctOptionIds: ['sample_q2_c'],
      explanation:
        'Each comparison halves the remaining search interval, giving logarithmic O(log n) steps in the worst case.',
      questionType: 'single',
      sourceDocumentId: docId,
      sourcePage: 1,
      confidence: 0.99,
      verificationStatus: 'verified',
    },
    {
      id: 'sample_q3',
      questionNumber: 3,
      questionText:
        'Which normal form eliminates transitive functional dependencies on non-prime attributes?',
      options: [
        { id: 'sample_q3_a', text: 'First Normal Form (1NF)' },
        { id: 'sample_q3_b', text: 'Second Normal Form (2NF)' },
        { id: 'sample_q3_c', text: 'Third Normal Form (3NF)' },
        { id: 'sample_q3_d', text: 'Unnormalized Form' },
      ],
      correctOptionIds: ['sample_q3_c'],
      explanation:
        'A relation is in 3NF when it is in 2NF and no non-prime attribute depends transitively on a candidate key.',
      questionType: 'single',
      sourceDocumentId: docId,
      sourcePage: 1,
      confidence: 0.98,
      verificationStatus: 'verified',
    },
    {
      id: 'sample_q4',
      questionNumber: 4,
      questionText:
        'Which HTTP status code indicates that a request succeeded and a new resource was created?',
      options: [
        { id: 'sample_q4_a', text: '200 OK' },
        { id: 'sample_q4_b', text: '201 Created' },
        { id: 'sample_q4_c', text: '204 No Content' },
        { id: 'sample_q4_d', text: '304 Not Modified' },
      ],
      correctOptionIds: ['sample_q4_b'],
      explanation:
        '201 Created confirms the request succeeded and resulted in one or more new resources being created.',
      questionType: 'single',
      sourceDocumentId: docId,
      sourcePage: 2,
      confidence: 0.99,
      verificationStatus: 'verified',
    },
    {
      id: 'sample_q5',
      questionNumber: 5,
      questionText:
        'Which data structure operates strictly on a First-In, First-Out (FIFO) principle?',
      options: [
        { id: 'sample_q5_a', text: 'Stack' },
        { id: 'sample_q5_b', text: 'Queue' },
        { id: 'sample_q5_c', text: 'Binary Heap' },
        { id: 'sample_q5_d', text: 'Adjacency Matrix' },
      ],
      correctOptionIds: ['sample_q5_b'],
      explanation:
        'Elements added to the rear of a queue are removed from the front in the exact order they arrived.',
      questionType: 'single',
      sourceDocumentId: docId,
      sourcePage: 2,
      confidence: 0.99,
      verificationStatus: 'verified',
    },
    {
      id: 'sample_q6',
      questionNumber: 6,
      questionText:
        'In TCP/IP networking, which protocol translates human-readable domain names into IP addresses?',
      options: [
        { id: 'sample_q6_a', text: 'DHCP' },
        { id: 'sample_q6_b', text: 'ARP' },
        { id: 'sample_q6_c', text: 'DNS' },
        { id: 'sample_q6_d', text: 'ICMP' },
      ],
      correctOptionIds: ['sample_q6_c'],
      explanation:
        'The Domain Name System (DNS) resolves domain names like example.com to numerical IP addresses.',
      questionType: 'single',
      sourceDocumentId: docId,
      sourcePage: 2,
      confidence: 0.99,
      verificationStatus: 'verified',
    },
  ];

  return { document, questions };
}
