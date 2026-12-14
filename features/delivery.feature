Feature: Reliable delivery of an approved embedded report
  As a participant, I want a receiver to keep exactly what I shared
  and a way to recover it when the site does not confirm receipt.

  @test-approved-delivery
  Scenario: The demo saves the approved snapshot exactly once
    Given I reviewed a note and transcript in the embedded widget
    And I selected both for sharing
    When I send my feedback to the demo and download its accepted report
    Then the report file matches the delivered payload
    And importing it preserves the note and transcript without granting new sharing permission
    And the widget displays a receipt only after the site acknowledges acceptance

  @test-redacted-delivery
  Scenario: Unapproved text cannot be recovered from the downloaded prompt
    Given I reviewed a note and transcript without choosing to share either
    When I send the report and download the demo's copy
    Then neither the delivered object nor the file contains the note or transcript
    And the AI prompt contains neither text

  @test-unconfirmed-delivery
  Scenario: A missing receiver leaves a recoverable copy
    Given I sent a reviewed note to a page with no report receiver
    When I minimize the widget and reopen it
    Then I see that receipt is unconfirmed
    And I can download the exact approved report
    And the widget waits for my explicit retry before sending again
    And a later acknowledgement completes delivery

  @test-isolated-retry
  Scenario: Retries are isolated from receiver edits and stale acknowledgements
    Given a receiver changed the event payload without acknowledging it
    When I retry the delivery
    Then the receiver gets the original approved snapshot with the same delivery ID
    And a late acknowledgement after I discard cannot dismiss a different session
