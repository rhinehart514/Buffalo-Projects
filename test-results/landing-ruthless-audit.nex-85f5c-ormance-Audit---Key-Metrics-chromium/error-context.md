# Page snapshot

```yaml
- generic [active] [ref=e1]:
    - banner [ref=e2]:
        - link "Skip to main content" [ref=e3] [cursor=pointer]:
            - /url: "#main-content"
        - generic [ref=e4]:
            - link "Buffalo Projects home" [ref=e6] [cursor=pointer]:
                - /url: /
                - img "Buffalo Projects Logo" [ref=e8]
            - navigation [ref=e9]:
                - link "Home" [ref=e11] [cursor=pointer]:
                    - /url: /
                - link "'26" [ref=e13] [cursor=pointer]:
                    - /url: /26
                    - generic [ref=e14]: "'26"
            - button "Sign In" [ref=e16] [cursor=pointer]
    - main [ref=e17]:
        - status [ref=e18]:
            - img [ref=e19]
            - generic [ref=e21]: Loading Buffalo Projects
    - region "Notifications alt+T"
```
