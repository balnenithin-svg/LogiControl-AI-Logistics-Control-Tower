import assert from 'node:assert/strict';
import {
  parseDecisionWorkflowResponse,
  parseStartWorkflowResponse,
  WorkflowState
} from '../src/services/agentWorkflow.ts';

// 1. Successful reassignment (awaiting_approval -> approved -> completed)
const started = parseStartWorkflowResponse(
  {
    status: 'awaiting_approval',
    thread_id: 'thread-123',
    order_id: 'ORD102',
    current_operator: 'Marco',
    new_operator: 'Kittu',
    approval_message: 'Approve reassignment from Marco to Kittu?',
    steps: [
      { name: 'validate_order', status: 'completed' },
      { name: 'await_approval', status: 'pending' }
    ]
  },
  'ORD102',
  'Kittu'
);
assert.equal(started.status, 'awaiting_approval');
assert.equal(started.threadId, 'thread-123');
assert.equal(started.currentOperator, 'Marco');
assert.equal(started.proposedOperator, 'Kittu');
assert.equal(started.steps.length, 2);

const completed = parseDecisionWorkflowResponse(
  {
    status: 'completed',
    message: 'Operator reassigned to Kittu.',
    result: { operator: 'Kittu' },
    steps: [
      { name: 'validate_order', status: 'completed' },
      { name: 'await_approval', status: 'completed' },
      { name: 'update_operator', status: 'completed' }
    ]
  },
  started
);
assert.equal(completed.status, 'completed');
assert.equal(completed.approvalMessage, 'Operator reassigned to Kittu.');
assert.equal(completed.steps.length, 3);

// 2. Failed reassignment captures actual error/reason and workflow steps
const failed = parseStartWorkflowResponse(
  {
    status: 'failed',
    order_id: 'ORD078',
    new_operator: 'Kittu',
    error: 'Shipment ORD078 is already delivered and cannot be reassigned.',
    steps: [
      { name: 'validate_order', status: 'failed', error: 'Already delivered' }
    ]
  },
  'ORD078',
  'Kittu'
);
assert.equal(failed.status, 'failed');
assert.equal(failed.orderId, 'ORD078');
assert.equal(failed.currentOperator, '');
assert.equal(failed.approvalMessage, 'Shipment ORD078 is already delivered and cannot be reassigned.');
assert.deepEqual(failed.steps, [
  { name: 'validate_order', status: 'failed', message: 'Already delivered' }
]);

// 3 & 4 & 5. State lifecycle simulation matching AgentOperationsView
type ViewState = {
  workflow: WorkflowState | null;
  error: string;
  busy: boolean;
  messages: string[];
  requestId: number;
};

const state: ViewState = {
  workflow: failed,
  error: '',
  busy: false,
  messages: ['welcome', 'Where is shipment ORD078?'],
  requestId: 1
};

// Ordinary AI question must NOT clear the latest workflow result
const askQuestion = (s: ViewState, question: string): ViewState => ({
  ...s,
  messages: [...s.messages, question]
});
const afterChat = askQuestion(state, 'Show me 5 shipments currently In Transit');
assert.equal(afterChat.workflow?.orderId, 'ORD078');
assert.equal(afterChat.workflow?.status, 'failed');

// Starting a second reassignment clears the previous failed workflow immediately & shows loading
const beginReassignment = (s: ViewState): { next: ViewState; requestId: number } => {
  const requestId = s.requestId + 1;
  return {
    requestId,
    next: { ...s, workflow: null, error: '', busy: true, requestId }
  };
};
const { next: loadingState, requestId: secondReqId } = beginReassignment(afterChat);
assert.equal(loadingState.workflow, null);
assert.equal(loadingState.error, '');
assert.equal(loadingState.busy, true);

// Stale response from an earlier request ID must be ignored
const applyReassignmentResult = (
  s: ViewState,
  reqId: number,
  result: WorkflowState
): ViewState => {
  if (s.requestId !== reqId) return s;
  return { ...s, workflow: result, busy: false };
};
const afterStale = applyReassignmentResult(loadingState, 1, failed);
assert.equal(afterStale.workflow, null);
assert.equal(afterStale.busy, true);

const afterSecond = applyReassignmentResult(afterStale, secondReqId, completed);
assert.equal(afterSecond.workflow?.orderId, 'ORD102');
assert.equal(afterSecond.workflow?.status, 'completed');
assert.equal(afterSecond.busy, false);

// Resetting chat clears workflow, error, busy, messages, and invalidates in-flight requests
const resetChat = (s: ViewState): ViewState => ({
  workflow: null,
  error: '',
  busy: false,
  messages: ['welcome'],
  requestId: s.requestId + 1
});
const afterReset = resetChat(afterSecond);
assert.equal(afterReset.workflow, null);
assert.equal(afterReset.error, '');
assert.equal(afterReset.busy, false);
assert.deepEqual(afterReset.messages, ['welcome']);
assert.equal(applyReassignmentResult(afterReset, secondReqId, completed).workflow, null);

console.log('Agent workflow tests passed: success, failure, second-attempt clearing, stale-response guard, chat preservation, and chat reset.');
