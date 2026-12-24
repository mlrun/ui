Feature: Project lifecycle and settings in ORIS mode

    The app runs as in ORIS (Module Federation): project changes go to the leader (Orca) and its authorization
    service, which the mock server serves (tests/mockServer/orcaMock.js). The settings save goes to MLRun, which
    forwards a change of the common fields to the leader (ML-13217, until ORIS-5417). ORIS-5399: project settings after
    an owner change, and the leader's archive and unarchive states.

    Background:
        Given the app runs in ORIS mode

    @MLORIS
    @passive
    @smoke
    Scenario: MLORIS001 - Archive and unarchive request the leader's archived and online states
        * "oris-archive-project" project is created on the leader by "admin"
        Given open url
        And wait load page
        Then check "oris-archive-project" value in "name" column in "Projects_Table" table on "Projects" wizard
        Then select "Archive" option in action menu on "Projects" wizard in "Projects_Table" table at row with "oris-archive-project" value in "name" column
        Then verify if "Common_Popup" popup dialog appears
        Then click on "Confirm_Button" element on "Common_Popup" wizard
        Then the last update of "oris-archive-project" project requests the "archived" state from the leader
        And "oris-archive-project" project is "archived" on the leader
        Then check "oris-archive-project" value not in "name" column in "Projects_Table" table on "Projects" wizard
        Then click on "Archive_Projects_Button" element on "Projects" wizard
        Then check "oris-archive-project" value in "name" column in "Projects_Table" table on "Projects" wizard
        Then select "Unarchive" option in action menu on "Projects" wizard in "Projects_Table" table at row with "oris-archive-project" value in "name" column
        Then the last update of "oris-archive-project" project requests the "online" state from the leader
        And "oris-archive-project" project is "online" on the leader

    @MLORIS
    @passive
    @smoke @sanity
    Scenario: MLORIS002 - A settings edit after the owner changed on the leader keeps the new owner
        * "oris-edit-project" project is created on the leader by "admin"
        When open the "general" tab of "oris-edit-project" project settings
        And wait load page
        # the page has loaded the project with its first owner and op id
        Given the leader transfers "oris-edit-project" project to "bob"
        When change the project description to "Edited after the transfer"
        Then the last settings save of "oris-edit-project" project is accepted by MLRun with "bob" owner
        And "oris-edit-project" project has "Edited after the transfer" description on the leader
        And "oris-edit-project" project is owned by "bob" on the leader
        Then verify if "Notification_Popup" popup dialog appears
        Then "Notification_Popup" element on "Notification_Popup" should contain "Data was edited successfully" value

    @MLORIS
    @passive
    @smoke
    Scenario: MLORIS003 - Changing the owner in the owner box and then editing keeps the new owner
        * "oris-owner-box-project" project is created on the leader by "admin"
        When open the "general" tab of "oris-owner-box-project" project settings
        And wait load page
        Then the project owner in the owner box is "admin"
        When change the project owner to "bob" in the owner box
        Then verify if "Notification_Popup" popup dialog appears
        Then "Notification_Popup" element on "Notification_Popup" should contain "Owner updated successfully. It may take a few moments to synchronize changes." value
        Then the project owner in the owner box is "bob"
        When change the project description to "Edited after the owner box"
        Then the last settings save of "oris-owner-box-project" project is accepted by MLRun with "bob" owner
        And "oris-owner-box-project" project has "Edited after the owner box" description on the leader
        And "oris-owner-box-project" project is owned by "bob" on the leader

    @MLORIS
    @passive
    @smoke @sanity
    Scenario: MLORIS004 - Saving members keeps every role of the members the save did not touch
        * "oris-members-project" project is created on the leader by "admin"
        * the leader adds members to "oris-members-project" project:
            | role    | members     |
            | viewer  | admin,carol |
            | curator | carol       |
            | editor  | dave        |
        # admin, the previous owner, gets Admin on top of Viewer
        * the leader transfers "oris-members-project" project to "bob"
        When open the "members" tab of "oris-members-project" project settings
        And wait load page
        Then "bob" member is shown with the "Owner" role
        Then "admin" member is shown with the "Admin" role
        Then "carol" member is shown with the "Curator" role
        When remove "dave" member from project members
        And apply the project members changes
        Then verify if "Notification_Popup" popup dialog appears
        Then "Notification_Popup" element on "Notification_Popup" should contain "Members updated successfully" value
        Then the members of "oris-members-project" project on the leader are:
            | role    | members     |
            | Owner   | bob         |
            | Admin   | admin       |
            | Editor  |             |
            | Builder |             |
            | Curator | carol       |
            | Viewer  | admin,carol |
        Then "admin" member is shown with the "Admin" role
        Then "dave" member is not shown

    @MLORIS
    @passive
    @smoke @sanity
    Scenario: MLORIS005 - A user below Admin opens the project settings without a members error
        * "oris-viewer-project" project is created on the leader by "bob"
        * the leader adds members to "oris-viewer-project" project:
            | role   | members |
            | viewer | admin   |
        When open the "general" tab of "oris-viewer-project" project settings
        And wait load page
        Then the leader answers the policies request of "oris-viewer-project" project with 403
        And the project settings tabs are "General, Secrets, Trusted Issuers"
        And no notification is shown

    @MLORIS
    @passive
    @smoke
    Scenario: MLORIS006 - An owner adds, edits and deletes a trusted issuer
        * "oris-issuers-project" project is created on the leader by "admin"
        When open the "trusted-issuers" tab of "oris-issuers-project" project settings
        And wait load page
        Then the trusted issuers empty state is shown
        When add a trusted issuer:
            | field      | value                                   |
            | name       | bank-customers                          |
            | issuer_url | https://login.bank.com/realms/customers |
        Then verify if "Notification_Popup" popup dialog appears
        Then "Notification_Popup" element on "Notification_Popup" should contain "Issuer created successfully" value
        Then the trusted issuers table is shown
        Then "bank-customers" trusted issuer has no audience set
        Then "bank-customers" trusted issuer is shown with "–" usage
        When edit "bank-customers" trusted issuer:
            | field     | value               |
            | audiences | fraud-api,loans-api |
        Then verify if "Notification_Popup" popup dialog appears
        Then "Notification_Popup" element on "Notification_Popup" should contain "Issuer edited successfully" value
        Then "bank-customers" trusted issuer has "fraud-api,loans-api" audiences
        When delete "bank-customers" trusted issuer
        Then verify if "Notification_Popup" popup dialog appears
        Then "Notification_Popup" element on "Notification_Popup" should contain "Issuer deleted successfully" value
        Then the trusted issuers empty state is shown

    @MLORIS
    @passive
    @smoke
    Scenario: MLORIS007 - A failed live issuer check keeps the add form open
        * "oris-issuers-check-project" project is created on the leader by "admin"
        When open the "trusted-issuers" tab of "oris-issuers-check-project" project settings
        And wait load page
        When add a trusted issuer:
            | field      | value                      |
            | name       | broken-idp                 |
            | issuer_url | https://unreachable.idp.io |
        Then the trusted issuer modal is still open with the "MLRunBadRequestError('Live issuer check failed: https://unreachable.idp.io is unreachable')" error

    @MLORIS
    @passive
    @smoke
    Scenario: MLORIS008 - An issuer that functions use can't be deleted
        * the leader adds members to "default" project:
            | role  | members |
            | admin | admin   |
        When open the "trusted-issuers" tab of "default" project settings
        And wait load page
        Then "bank-customers" trusted issuer is shown with "3 functions" usage
        Then "bank-customers" trusted issuer has "ecliptos-agent-api" audiences
        Then "partner-acme" trusted issuer has no audience set
        Then deleting "bank-customers" trusted issuer is disabled with the "Used by 3 functions. Remove it from those functions first." hint

    @MLORIS
    @passive
    @smoke
    Scenario: MLORIS009 - A project Editor sees the trusted issuers read-only
        * "oris-issuers-readonly-project" project is created on the leader by "bob"
        * the leader adds members to "oris-issuers-readonly-project" project:
            | role   | members |
            | editor | admin   |
        * "okta-prod" trusted issuer is added to "oris-issuers-readonly-project" project on the backend
        When open the "trusted-issuers" tab of "oris-issuers-readonly-project" project settings
        And wait load page
        Then the trusted issuers table is shown
        Then "okta-prod" trusted issuer is shown with "–" usage
        Then "okta-prod" trusted issuer shows only its name
        Then the trusted issuers are read-only
