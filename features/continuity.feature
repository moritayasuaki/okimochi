Feature: Returning to the target and revisiting a marked moment
  As a participant, I can see why Companion stopped and decide how to continue.
  In Review I can revisit a moment of available media without recording another session.

  @test-empty-interruption
  Scenario: A tab switch before the first mark has a clear outcome
    Given Companion explains that switching tabs will stop capture by default
    When I start with no inputs, switch tabs and return before making any marks
    Then I see why capture stopped without an automatic restart
    And I can add feedback to that experience even though no moments were recorded

  @test-restart-companion
  Scenario: Restart with background capture only by explicit choice
    Given I saved a mark and started writing an unsaved note in Companion
    When I switch tabs and return with background capture off
    Then my mark is available to review and my draft is absent
    When I choose to continue in other tabs and start a new session
    Then switching tabs keeps the new session active
    And stopping the new session clears that permission

  @test-review-replay
  Scenario: Replay the time around a marked scene
    Given a paused sample film with a mark at twelve seconds
    When I open the replay from Review
    Then the six-second clip plays around my mark without starting capture
    And leaving the clip returns me to the same review without changing the original playhead or report

  @test-local-replay-binding
  Scenario: Replacing a local recording with a namesake prevents replay
    Given I marked a moment in a local audio file
    When I open the session while that same file is loaded
    Then I can replay its clip without saving the media in my report
    When I open another file with the same name
    Then the original report no longer offers replay
