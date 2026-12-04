# Marketplace

Once the chart is ready, to publish the agent in the **DS2 Module Marketplace**, the basic steps are:

**IMPORTANT: This is a Bonus step, and there is no debugging process for it**

* Create a zip file from the chart. Developers need to zip the contents of the chart folder. That is, if the chart is myagent/ , ie. :
  ```bash
  zip -r myagent/*
  ```
* Export the container image as a tar file, ie. :
  ```bash
  docker save -o myimagename.tar ghcr.io/myimage:1.0.0
  ```
* Publish the agent as an **on-premise** asset in the Marketplace.
  Log in to the Marketplace at <https://marketplacefrontend.central.ds2.icelab.cloud/> using the ds2 user and password provided and follow the instructions at 
<https://ds2-eu.github.io/documentation/modules/PORTAL/#13a-creating-an-on-premise-asset>

* Open a GitHub issue in this repository with the information related to your agent. Agents uploaded to the Marketplace without the GitHub issue won't be considered
  * Title: 'Marketplace Published Agent $myagent' where $myagent is the name of the agent in the Marketplace
  * Add any parameters needed for deployment: if you configured environment variables in the values file that need to be set,
    please include those values in the issue
  * Include a snapshot of the agent in the Marketplace pending approval
