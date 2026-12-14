Feature: From a participant's moment to a verified change
  A participant decides what matters. A developer can act on the approved evidence
  and repeat the same task on a new revision without inferring success from emotion.

  @test-import-preserves-voice
  Scenario: Separate developer hypotheses from a participant's statements
    Given an imported report asking to improve a moment
    When a developer records a hypothesis and a proposed change
    Then the participant's decision, words and feelings stay unchanged after reload
    And the approved participant export contains no developer annotations

  @test-correction-version
  Scenario: Correct my own submission while retaining the submitted version
    Given an imported participant report
    When the participant makes a correction copy and changes their decision
    Then both versions remain available with different decisions

  @test-scope-and-permission
  Scenario: Turn only the chosen object into an AI task
    Given approved moments about two objects with different requests and notes
    When I filter to one object and edit a moment
    Then the filter is retained and the other object stays out of the prompt
    When I create a task and explicitly include notes
    Then only the selected evidence and approved notes are included
    And the saved task does not retain private quotes or sharing consent

  @test-explicit-task-selection
  Scenario: Ask for evidence before prescribing a change
    Given a review with several moments
    When I select only an uncertain moment
    Then the AI task asks for clarification and excludes the other moments

  @test-compare-products
  Scenario: Keep unrelated experiences out of a combined AI prompt
    Given two websites with different target names
    When I combine their sessions
    Then I can explore them but cannot copy a misleading combined prompt

  @test-human-retest
  Scenario: Retest a revision and carry the answer into the next task
    Given a saved task with a goal, a baseline revision and a proposed change
    When a developer records an implementation on a different revision
    And a person repeats that task and explicitly reports the outcome
    Then both revisions and the human answers are linked after reload
    And a follow-up prompt includes the outcome and what to preserve

  @test-wrong-revision
  Scenario: Reject an unrelated target or build
    Given a development task for a specific target and revision
    When the candidate session supplies a conflicting timeline
    Then the candidate is not counted as a verified retest

  @test-no-automatic-success
  Scenario: Do not infer progress from a quieter session
    Given no participant answer or an incomplete task
    When the retest is assessed
    Then there is no automatic success even if the experience seems easier
    And a loss of something valuable remains visible even when the task is complete

  @test-sample-iteration
  Scenario: Try a complete iteration without external tools or sensors
    Given a person has marked a difficulty comparing trails in the included sample
    When they create a scoped improvement task and choose the revised sample
    Then distance is visible before selection and search still works
    And the person can record whether the change helped and whether anything was lost

  @test-task-feature
  Scenario: Carry the selected behavior into the target's development tests
    Given a task with a participant decision and a private note
    When a developer downloads the proposed Gherkin feature
    Then the feature names the goal, revision, scope and acceptance check
    And no raw participant quote or injected scenario enters the feature
