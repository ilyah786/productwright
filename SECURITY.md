# Security

## Report a problem

Please do not open a public issue for a security problem. Use GitHub's private form: on this repository's **Security** tab, choose **Report a vulnerability**. Only the maintainer sees what you write there.

Say what someone could do with the problem, and give the steps or the smallest page that shows it. This is a small project, so there is no promised time for an answer.

Only the newest version gets fixes.

## What to know when you use the tool

- **It opens your app in a real browser.** Point it only at apps and pages you trust.
- **`--setup` runs code.** The module you name runs on your machine with your rights, like any script.
- **Closing the network is a separate step.** `scripts/sandboxed.sh` stops a command from reaching other machines. It does not limit which files the command can read or write. Without it, `--block-outside` or `--repeatable` refuses the page's requests to other machines, but does not hold back the tool itself.
- **Results can hold private data.** Captures, findings and screenshots contain the texts and addresses of your screens. Look through them before you share them.

A wrong verdict is not a security problem: use the "Wrong verdict" issue form.
