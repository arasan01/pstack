# Choosing controls and specifying their behavior

| Task | Why this control fits | Behavior to settle before implementation |
| --- | --- | --- |
| Choose one of several options | Use radio buttons when users need to compare choices. Use a menu for a longer list they open infrequently. | Choose the initial value. Specify whether no selection is valid and whether changes take effect immediately or after confirmation. |
| Toggle a setting | Use a switch for an immediate change. Use checkboxes when users apply several settings together with **Apply**. Follow the target OS conventions. | Write an affirmative label that reads naturally in both states. Define the pending state and how users recover from failure. |
| Edit several items | Let users select records in a table. Show the selection count and scope beside the command. | Define what stays selected after filtering, how to show mixed values, and which changes one undo reverses. |
| Adjust a continuous value | Use faders to compare channels, knobs to save space, and fields to enter exact values. | Set the units, range, step, and default. Define coarse and fine adjustment. Specify how the user commits or cancels a typed edit. |
| Require a decision to continue | Use a dialog when the task cannot continue without an answer. | Specify where focus starts, what Escape does, and where focus returns after dismissal. Decide how the dialog explains destructive actions. |
| Notify the user | Use a temporary notice for completion when users can continue working. Keep actionable failures near the affected item. | Decide how often the notice is announced, how to retry, and where the user can find the result after the notice disappears. |

If a reconnecting input looks as though its gain is zero, the operator may raise the fader in response. Show the device's connection state separately from the time the app last read the gain. Specify whether the user can edit that gain value. Disconnect the device, reconnect it, and replace it with another device of the same name. Check that the interface distinguishes connection state from gain at each step.

## Predicting the result of a routing change

In a matrix with 4 inputs and 4 outputs, labels such as A through D and 1 through 4 do not say which way the signal goes. Label rows with source ports and columns with destination buses. When a cell receives focus, identify both endpoints and the route state. For example: "Input Mic 2 to broadcast bus, disconnected." Keep the relevant row and column headers visible during horizontal scrolling.

![Source-by-destination matrix with Mic 2 to Broadcast pending while other routes remain on or off](../assets/studies/routing.webp)

Find **Mic 2** in the **Broadcast** column. The cell shows **Pending**, and the status line names both endpoints. The **Playback** route in the same column shows **On**. When offering a retry, name both endpoints so the user knows which route the command affects.

If the device acknowledges changes asynchronously, mark the affected cell as pending until the reply arrives. Do not show the route as connected on press. If the request fails, show the previous state and offer a retry that names the source and destination. Submit changes for two cells before either reply arrives. Check that each reply updates only the cell it refers to.

Use a matrix when operators often need to answer both "Where does this input go?" and "What feeds this bus?" For initial setup of one input, a form can keep the input name visible and list its destinations. That layout can reduce the chance of changing the wrong route. If both views exist, disconnect a route in one view and check that the other shows the same route as disconnected.
