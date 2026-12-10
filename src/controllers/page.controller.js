function homePage(req, res) {
  return res.render("pages/home", {
    title: "My Portfolio",
  });
}

function dashboardPage(req, res) {
  return res.render("pages/dashboard", {
    title: "Your dashboard",
  });
}

module.exports = {
  homePage,
  dashboardPage,
};
