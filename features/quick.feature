Feature: Review a few moments without interrupting the experience
  As a participant I want to choose what to preserve or improve after capture
  and describe a feeling or relationship only if it helps me.

  @test-quick-mobile-decisions
  Scenario: One choice saves the moment and advances
    Given I have marked two moments with every sensor off
    When I stop and choose Quick review on a phone
    Then I see Preserve, Improve and Unsure without scrolling through suggestions
    When I add a note, choose Improve, go back and change my mind to Unsure
    Then the note remains and the old request to improve is cleared
    And skipping the other moment leaves it undecided
    And nothing is shared automatically

  @test-quick-feeling-and-context
  Scenario: A difficult feeling can be worth keeping
    Given a game reported a scene overlapping my mark
    When I choose the scene and open the optional detailed review
    And I report fear and choose Preserve
    Then the next review still distinguishes a confirmed scene from a timing match
    And my choice and feeling appear together

  @test-quick-priority
  Scenario: Personal feedback comes before incidental activity
    Given a session includes activity, a transcript, a note and a mark
    When I open Quick review
    Then the transcript, note and mark come first in session order
    And skipped moments and suggestions stay out of my task selection
    And I can still review other activity

  @test-quick-widget
  Scenario: The embedded widget keeps quick decisions local until sharing
    Given I mark a moment in an embedded experience
    When I choose Improve in Quick review
    Then the page has received no feedback
    When I open Full review and send the report
    Then the page receives my decision without my private note

  @test-quick-replay
  Scenario: Replay a marked clip without losing a draft
    Given I have marked two moments in a sample movie
    And I am writing a private note about the second moment in Quick review
    When I replay that clip and return
    Then the same moment and draft remain open without another capture
    And the note only enters the report after I choose an action
